-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Derived from read-only Production schema inspection on 2026-12-04.
-- The Production migration history must be reconciled and this function must
-- pass isolated staging tests before any migration is generated or applied.
--
-- payment_provider_events.payment_intent_id references payment_intents(id).
-- MantiGO uses mantigo_financial_ledger, so that FK must remain NULL.
-- This function atomically records the provider event and changes the ledger.

CREATE OR REPLACE FUNCTION public.process_verified_mantigo_paymob_callback(
  p_ledger_id text,
  p_provider_order_id text,
  p_provider_transaction_id text,
  p_external_event_id text,
  p_amount numeric,
  p_currency text,
  p_success boolean,
  p_signature_verified boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_ledger public.mantigo_financial_ledger%rowtype;
  v_existing public.payment_provider_events%rowtype;
  v_next_status text;
  v_payload jsonb;
  v_inserted_event_id varchar;
  v_existing_ledger_id text;
BEGIN
  IF p_signature_verified IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'PAYMOB_SIGNATURE_NOT_VERIFIED';
  END IF;
  IF coalesce(trim(p_ledger_id), '') = ''
     OR coalesce(trim(p_provider_order_id), '') = ''
     OR coalesce(trim(p_provider_transaction_id), '') = ''
     OR coalesce(trim(p_external_event_id), '') = '' THEN
    RAISE EXCEPTION 'MANTIGO_PROVIDER_IDENTIFIERS_REQUIRED';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0
     OR coalesce(trim(p_currency), '') = ''
     OR p_success IS NULL THEN
    RAISE EXCEPTION 'MANTIGO_PROVIDER_AMOUNT_CURRENCY_STATE_REQUIRED';
  END IF;

  SELECT *
    INTO v_ledger
    FROM public.mantigo_financial_ledger
   WHERE id = p_ledger_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MANTIGO_FINANCIAL_RECORD_NOT_FOUND';
  END IF;
  IF abs(v_ledger.gross_amount - p_amount) > 0.01
     OR upper(v_ledger.currency) <> upper(p_currency) THEN
    RAISE EXCEPTION 'MANTIGO_AMOUNT_CURRENCY_MISMATCH';
  END IF;
  IF upper(coalesce(v_ledger.provider, '')) <> 'PAYMOB' THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_PROVIDER_MISMATCH';
  END IF;
  -- provider_intent_id stores Paymob's intention ID (pi_*), while the
  -- callback's order.id is the separate numeric intention_order_id.
  -- Correlate order.id with the persisted metadata value created by
  -- mantigo-payment-intent; never compare these two different identifiers.
  IF coalesce(v_ledger.provider_intent_id, '') = ''
     OR coalesce(v_ledger.metadata ->> 'paymob_intention_order_id', '') <> p_provider_order_id THEN
    RAISE EXCEPTION 'MANTIGO_PROVIDER_ORDER_MISMATCH';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.payment_provider_events
   WHERE provider = 'PAYMOB'
     AND external_event_id = p_external_event_id;

  IF FOUND THEN
    v_existing_ledger_id := coalesce(
      v_existing.raw_payload ->> 'ledger_id',
      v_existing.raw_payload #>> '{obj,order,merchant_order_id}',
      v_existing.raw_payload #>> '{order,merchant_order_id}'
    );
    IF v_existing.event_type <> 'MANTIGO_RIDE_PAYMENT'
       OR v_existing_ledger_id IS DISTINCT FROM p_ledger_id THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH';
    END IF;

    -- Recover the legacy v11 failure mode where the event was inserted before
    -- the ledger update and the update failed. Re-verified callbacks can repair
    -- that exact event/ledger pair without creating a second provider event.
    IF v_existing.status IN ('PAID', 'FAILED') AND v_ledger.payment_status = 'PENDING' THEN
      UPDATE public.mantigo_financial_ledger
         SET payment_status = v_existing.status,
             payment_reference = p_external_event_id,
             provider = 'PAYMOB',
             provider_intent_id = p_provider_order_id,
             provider_transaction_id = p_provider_transaction_id,
             payment_confirmed_at = CASE WHEN v_existing.status = 'PAID' THEN now() ELSE NULL END,
             updated_at = now()
       WHERE id = p_ledger_id
         AND payment_status = 'PENDING'
      RETURNING * INTO v_ledger;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'MANTIGO_LEGACY_EVENT_RECOVERY_RACE';
      END IF;
      RETURN jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'recovered_legacy_event', true,
        'status', v_ledger.payment_status,
        'ride_id', v_ledger.ride_id,
        'customer_id', v_ledger.customer_id,
        'reconciliation_required', false
      );
    END IF;

    IF v_existing.status IN ('PAID', 'FAILED')
       AND v_ledger.payment_status = v_existing.status THEN
      RETURN jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'status', v_ledger.payment_status,
        'ride_id', v_ledger.ride_id,
        'customer_id', v_ledger.customer_id,
        'reconciliation_required', false
      );
    END IF;

    -- Any other existing event/ledger state disagreement is surfaced for
    -- manual reconciliation; never overwrite a final ledger state.
    UPDATE public.payment_provider_events
       SET status = 'RECONCILIATION_REQUIRED',
           error_message = 'MANTIGO_PROVIDER_EVENT_LEDGER_STATE_CONFLICT'
     WHERE id = v_existing.id;
    RETURN jsonb_build_object(
      'ok', false,
      'idempotent', true,
      'status', v_ledger.payment_status,
      'ride_id', v_ledger.ride_id,
      'customer_id', v_ledger.customer_id,
      'reconciliation_required', true
    );
  END IF;

  v_next_status := CASE WHEN p_success THEN 'PAID' ELSE 'FAILED' END;
  v_payload := jsonb_build_object(
    'ledger_id', p_ledger_id,
    'provider_order_id', p_provider_order_id,
    'provider_transaction_id', p_provider_transaction_id,
    'external_event_id', p_external_event_id,
    'amount', p_amount,
    'currency', upper(p_currency),
    'success', p_success,
    'signature_verified', true
  );

  -- Never downgrade or overwrite a final payment state. Record conflicting
  -- signed callbacks for reconciliation without changing the financial row.
  IF v_ledger.payment_status NOT IN ('PENDING', v_next_status) THEN
    INSERT INTO public.payment_provider_events(
      id, tenant_id, provider, event_type, payment_intent_id,
      external_event_id, status, signature_verified, raw_payload,
      processed_at, error_message
    )
    VALUES (
      gen_random_uuid()::text, 'MNTY-PLATFORM', 'PAYMOB',
      'MANTIGO_RIDE_PAYMENT', NULL, p_external_event_id,
      'RECONCILIATION_REQUIRED', true, v_payload, now(),
      'MANTIGO_PAYMENT_FINAL_STATE_CONFLICT'
    )
    ON CONFLICT (provider, external_event_id) DO NOTHING
    RETURNING id INTO v_inserted_event_id;

    IF v_inserted_event_id IS NULL THEN
      SELECT * INTO v_existing
        FROM public.payment_provider_events
       WHERE provider = 'PAYMOB'
         AND external_event_id = p_external_event_id;
      v_existing_ledger_id := coalesce(
        v_existing.raw_payload ->> 'ledger_id',
        v_existing.raw_payload #>> '{obj,order,merchant_order_id}',
        v_existing.raw_payload #>> '{order,merchant_order_id}'
      );
      IF v_existing.event_type <> 'MANTIGO_RIDE_PAYMENT'
         OR v_existing_ledger_id IS DISTINCT FROM p_ledger_id THEN
        RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH';
      END IF;
    END IF;

    RETURN jsonb_build_object(
      'ok', false,
      'idempotent', v_inserted_event_id IS NULL,
      'status', v_ledger.payment_status,
      'ride_id', v_ledger.ride_id,
      'customer_id', v_ledger.customer_id,
      'reconciliation_required', true
    );
  END IF;

  IF v_ledger.payment_status = 'PENDING' THEN
    UPDATE public.mantigo_financial_ledger
       SET payment_status = v_next_status,
           payment_reference = p_external_event_id,
           provider = 'PAYMOB',
           provider_intent_id = p_provider_order_id,
           provider_transaction_id = p_provider_transaction_id,
           payment_confirmed_at = CASE WHEN p_success THEN now() ELSE NULL END,
           updated_at = now()
     WHERE id = p_ledger_id
       AND payment_status = 'PENDING'
    RETURNING * INTO v_ledger;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'MANTIGO_PAYMENT_STATE_RACE';
    END IF;
  END IF;

  -- The event and ledger transition commit or roll back together. Do not put
  -- the MantiGO ledger ID in payment_intent_id: that FK targets payment_intents.
  INSERT INTO public.payment_provider_events(
    id, tenant_id, provider, event_type, payment_intent_id,
    external_event_id, status, signature_verified, raw_payload, processed_at
  )
  VALUES (
    gen_random_uuid()::text, 'MNTY-PLATFORM', 'PAYMOB',
    'MANTIGO_RIDE_PAYMENT', NULL, p_external_event_id,
    v_next_status, true, v_payload, now()
  )
  ON CONFLICT (provider, external_event_id) DO NOTHING
  RETURNING id INTO v_inserted_event_id;

  IF v_inserted_event_id IS NULL THEN
    SELECT * INTO v_existing
      FROM public.payment_provider_events
     WHERE provider = 'PAYMOB'
       AND external_event_id = p_external_event_id;
    v_existing_ledger_id := coalesce(
      v_existing.raw_payload ->> 'ledger_id',
      v_existing.raw_payload #>> '{obj,order,merchant_order_id}',
      v_existing.raw_payload #>> '{order,merchant_order_id}'
    );
    IF v_existing.event_type <> 'MANTIGO_RIDE_PAYMENT'
       OR v_existing_ledger_id IS DISTINCT FROM p_ledger_id THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH';
    END IF;
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'status', v_ledger.payment_status,
      'ride_id', v_ledger.ride_id,
      'customer_id', v_ledger.customer_id,
      'reconciliation_required', false
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'already_final', v_ledger.payment_status = v_next_status,
    'status', v_ledger.payment_status,
    'ride_id', v_ledger.ride_id,
    'customer_id', v_ledger.customer_id,
    'reconciliation_required', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.process_verified_mantigo_paymob_callback(
  text, text, text, text, numeric, text, boolean, boolean
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.process_verified_mantigo_paymob_callback(
  text, text, text, text, numeric, text, boolean, boolean
) FROM anon;
REVOKE ALL ON FUNCTION public.process_verified_mantigo_paymob_callback(
  text, text, text, text, numeric, text, boolean, boolean
) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.process_verified_mantigo_paymob_callback(
  text, text, text, text, numeric, text, boolean, boolean
) TO service_role;
