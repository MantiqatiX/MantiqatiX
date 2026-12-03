-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Derived from read-only Production schema inspection on 2026-12-04.
-- Reconcile remote migration history and test on isolated staging before use.
-- payment_provider_events.payment_intent_id references payment_intents(id).
-- MantiGO ledger IDs are text and must not be written into that FK.
-- Paymob order.id is HMAC-covered. merchant_order_id is not.
-- The MantiGO intention creator stores intention_order_id in ledger.metadata.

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
  v_existing_ledger_id text;
  v_next_status text;
  v_payload jsonb;
  v_event_id text;
  v_rate numeric;
  v_commission numeric;
  v_captain_net numeric;
BEGIN
  IF p_signature_verified IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'PAYMOB_SIGNATURE_NOT_VERIFIED';
  END IF;
  IF coalesce(trim(p_ledger_id), '') = ''
     OR coalesce(trim(p_provider_order_id), '') !~ '^[0-9]{1,32}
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
  IF upper(coalesce(v_ledger.provider, '')) <> 'PAYMOB'
     OR coalesce(trim(v_ledger.provider_intent_id), '') = ''
     OR coalesce(v_ledger.metadata ->> 'paymob_intention_order_id', '') <> trim(p_provider_order_id) THEN
    RAISE EXCEPTION 'MANTIGO_PAYMOB_ORDER_MISMATCH';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.payment_provider_events
   WHERE provider = 'PAYMOB'
     AND external_event_id = p_external_event_id;

  IF FOUND THEN
    -- Only the minimal, server-authored ledger_id projection is trusted.
    -- Older callback payloads may contain an unsigned merchant_order_id.
    v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
    IF v_existing_ledger_id IS NULL THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
    END IF;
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
      'reconciliation_required', v_existing.status = 'RECONCILIATION_REQUIRED'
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

  -- A distinct provider transaction against a final ledger is a reconciliation
  -- case, even when it reports the same final status. Never acknowledge it as
  -- an ordinary idempotent success or overwrite the settled payment.
  IF v_ledger.payment_status <> 'PENDING' THEN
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
    RETURNING id INTO v_event_id;

    IF v_event_id IS NULL THEN
      SELECT *
        INTO v_existing
        FROM public.payment_provider_events
       WHERE provider = 'PAYMOB'
         AND external_event_id = p_external_event_id;
      v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
      IF v_existing_ledger_id IS NULL THEN
        RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
      END IF;
      IF v_existing.event_type <> 'MANTIGO_RIDE_PAYMENT'
         OR v_existing_ledger_id IS DISTINCT FROM p_ledger_id THEN
        RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH';
      END IF;
    END IF;

    RETURN jsonb_build_object(
      'ok', false,
      'idempotent', v_event_id IS NULL,
      'status', v_ledger.payment_status,
      'ride_id', v_ledger.ride_id,
      'customer_id', v_ledger.customer_id,
      'reconciliation_required', true
    );
  END IF;

  IF p_success THEN
    SELECT commission_rate
      INTO v_rate
      FROM public.mantigo_financial_config
     WHERE id = true;

    IF v_rate IS NULL OR v_rate < 0 OR v_rate > 100 THEN
      RAISE EXCEPTION 'MANTIGO_COMMISSION_NOT_CONFIGURED_OR_INVALID';
    END IF;

    v_commission := round(v_ledger.gross_amount * v_rate / 100, 2);
    v_captain_net := round(v_ledger.gross_amount - v_commission, 2);

    UPDATE public.mantigo_financial_ledger
       SET payment_method = 'CARD',
           payment_status = 'PAID',
           commission_rate = v_rate,
           commission_amount = v_commission,
           captain_net_amount = v_captain_net,
           settlement_status = 'READY',
           payment_reference = p_external_event_id,
           provider = 'PAYMOB',
           provider_transaction_id = p_provider_transaction_id,
           payment_confirmed_at = now(),
           updated_at = now()
     WHERE id = p_ledger_id
       AND payment_status = 'PENDING'
    RETURNING * INTO v_ledger;
  ELSE
    UPDATE public.mantigo_financial_ledger
       SET payment_method = 'CARD',
           payment_status = 'FAILED',
           payment_reference = p_external_event_id,
           provider = 'PAYMOB',
           provider_transaction_id = p_provider_transaction_id,
           payment_confirmed_at = NULL,
           updated_at = now()
     WHERE id = p_ledger_id
       AND payment_status = 'PENDING'
    RETURNING * INTO v_ledger;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_STATE_RACE';
  END IF;

  -- Provider event and financial state commit or roll back together.
  -- provider_intent_id remains the original Paymob intention ID.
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
  RETURNING id INTO v_event_id;

  IF v_event_id IS NULL THEN
    SELECT *
      INTO v_existing
      FROM public.payment_provider_events
     WHERE provider = 'PAYMOB'
       AND external_event_id = p_external_event_id;
    v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
    IF v_existing_ledger_id IS NULL THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
    END IF;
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
    'status', v_ledger.payment_status,
    'ride_id', v_ledger.ride_id,
    'customer_id', v_ledger.customer_id,
    'commission_rate', v_ledger.commission_rate,
    'commission_amount', v_ledger.commission_amount,
    'captain_net_amount', v_ledger.captain_net_amount,
    'settlement_status', v_ledger.settlement_status,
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

     OR coalesce(trim(p_provider_transaction_id), '') !~ '^[0-9]{1,32}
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
  IF upper(coalesce(v_ledger.provider, '')) <> 'PAYMOB'
     OR coalesce(trim(v_ledger.provider_intent_id), '') = ''
     OR coalesce(v_ledger.metadata ->> 'paymob_intention_order_id', '') <> trim(p_provider_order_id) THEN
    RAISE EXCEPTION 'MANTIGO_PAYMOB_ORDER_MISMATCH';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.payment_provider_events
   WHERE provider = 'PAYMOB'
     AND external_event_id = p_external_event_id;

  IF FOUND THEN
    -- Only the minimal, server-authored ledger_id projection is trusted.
    -- Older callback payloads may contain an unsigned merchant_order_id.
    v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
    IF v_existing_ledger_id IS NULL THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
    END IF;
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
      'reconciliation_required', v_existing.status = 'RECONCILIATION_REQUIRED'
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

  -- A distinct provider transaction against a final ledger is a reconciliation
  -- case, even when it reports the same final status. Never acknowledge it as
  -- an ordinary idempotent success or overwrite the settled payment.
  IF v_ledger.payment_status <> 'PENDING' THEN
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
    RETURNING id INTO v_event_id;

    IF v_event_id IS NULL THEN
      SELECT *
        INTO v_existing
        FROM public.payment_provider_events
       WHERE provider = 'PAYMOB'
         AND external_event_id = p_external_event_id;
      v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
      IF v_existing_ledger_id IS NULL THEN
        RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
      END IF;
      IF v_existing.event_type <> 'MANTIGO_RIDE_PAYMENT'
         OR v_existing_ledger_id IS DISTINCT FROM p_ledger_id THEN
        RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH';
      END IF;
    END IF;

    RETURN jsonb_build_object(
      'ok', false,
      'idempotent', v_event_id IS NULL,
      'status', v_ledger.payment_status,
      'ride_id', v_ledger.ride_id,
      'customer_id', v_ledger.customer_id,
      'reconciliation_required', true
    );
  END IF;

  IF p_success THEN
    SELECT commission_rate
      INTO v_rate
      FROM public.mantigo_financial_config
     WHERE id = true;

    IF v_rate IS NULL OR v_rate < 0 OR v_rate > 100 THEN
      RAISE EXCEPTION 'MANTIGO_COMMISSION_NOT_CONFIGURED_OR_INVALID';
    END IF;

    v_commission := round(v_ledger.gross_amount * v_rate / 100, 2);
    v_captain_net := round(v_ledger.gross_amount - v_commission, 2);

    UPDATE public.mantigo_financial_ledger
       SET payment_method = 'CARD',
           payment_status = 'PAID',
           commission_rate = v_rate,
           commission_amount = v_commission,
           captain_net_amount = v_captain_net,
           settlement_status = 'READY',
           payment_reference = p_external_event_id,
           provider = 'PAYMOB',
           provider_transaction_id = p_provider_transaction_id,
           payment_confirmed_at = now(),
           updated_at = now()
     WHERE id = p_ledger_id
       AND payment_status = 'PENDING'
    RETURNING * INTO v_ledger;
  ELSE
    UPDATE public.mantigo_financial_ledger
       SET payment_method = 'CARD',
           payment_status = 'FAILED',
           payment_reference = p_external_event_id,
           provider = 'PAYMOB',
           provider_transaction_id = p_provider_transaction_id,
           payment_confirmed_at = NULL,
           updated_at = now()
     WHERE id = p_ledger_id
       AND payment_status = 'PENDING'
    RETURNING * INTO v_ledger;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_STATE_RACE';
  END IF;

  -- Provider event and financial state commit or roll back together.
  -- provider_intent_id remains the original Paymob intention ID.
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
  RETURNING id INTO v_event_id;

  IF v_event_id IS NULL THEN
    SELECT *
      INTO v_existing
      FROM public.payment_provider_events
     WHERE provider = 'PAYMOB'
       AND external_event_id = p_external_event_id;
    v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
    IF v_existing_ledger_id IS NULL THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
    END IF;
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
    'status', v_ledger.payment_status,
    'ride_id', v_ledger.ride_id,
    'customer_id', v_ledger.customer_id,
    'commission_rate', v_ledger.commission_rate,
    'commission_amount', v_ledger.commission_amount,
    'captain_net_amount', v_ledger.captain_net_amount,
    'settlement_status', v_ledger.settlement_status,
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

     OR coalesce(trim(p_external_event_id), '') <> ('paymob:' || trim(p_provider_transaction_id)) THEN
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
  IF upper(coalesce(v_ledger.provider, '')) <> 'PAYMOB'
     OR coalesce(trim(v_ledger.provider_intent_id), '') = ''
     OR coalesce(v_ledger.metadata ->> 'paymob_intention_order_id', '') <> trim(p_provider_order_id) THEN
    RAISE EXCEPTION 'MANTIGO_PAYMOB_ORDER_MISMATCH';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.payment_provider_events
   WHERE provider = 'PAYMOB'
     AND external_event_id = p_external_event_id;

  IF FOUND THEN
    -- Only the minimal, server-authored ledger_id projection is trusted.
    -- Older callback payloads may contain an unsigned merchant_order_id.
    v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
    IF v_existing_ledger_id IS NULL THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
    END IF;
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
      'reconciliation_required', v_existing.status = 'RECONCILIATION_REQUIRED'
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

  -- A distinct provider transaction against a final ledger is a reconciliation
  -- case, even when it reports the same final status. Never acknowledge it as
  -- an ordinary idempotent success or overwrite the settled payment.
  IF v_ledger.payment_status <> 'PENDING' THEN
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
    RETURNING id INTO v_event_id;

    IF v_event_id IS NULL THEN
      SELECT *
        INTO v_existing
        FROM public.payment_provider_events
       WHERE provider = 'PAYMOB'
         AND external_event_id = p_external_event_id;
      v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
      IF v_existing_ledger_id IS NULL THEN
        RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
      END IF;
      IF v_existing.event_type <> 'MANTIGO_RIDE_PAYMENT'
         OR v_existing_ledger_id IS DISTINCT FROM p_ledger_id THEN
        RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH';
      END IF;
    END IF;

    RETURN jsonb_build_object(
      'ok', false,
      'idempotent', v_event_id IS NULL,
      'status', v_ledger.payment_status,
      'ride_id', v_ledger.ride_id,
      'customer_id', v_ledger.customer_id,
      'reconciliation_required', true
    );
  END IF;

  IF p_success THEN
    SELECT commission_rate
      INTO v_rate
      FROM public.mantigo_financial_config
     WHERE id = true;

    IF v_rate IS NULL OR v_rate < 0 OR v_rate > 100 THEN
      RAISE EXCEPTION 'MANTIGO_COMMISSION_NOT_CONFIGURED_OR_INVALID';
    END IF;

    v_commission := round(v_ledger.gross_amount * v_rate / 100, 2);
    v_captain_net := round(v_ledger.gross_amount - v_commission, 2);

    UPDATE public.mantigo_financial_ledger
       SET payment_method = 'CARD',
           payment_status = 'PAID',
           commission_rate = v_rate,
           commission_amount = v_commission,
           captain_net_amount = v_captain_net,
           settlement_status = 'READY',
           payment_reference = p_external_event_id,
           provider = 'PAYMOB',
           provider_transaction_id = p_provider_transaction_id,
           payment_confirmed_at = now(),
           updated_at = now()
     WHERE id = p_ledger_id
       AND payment_status = 'PENDING'
    RETURNING * INTO v_ledger;
  ELSE
    UPDATE public.mantigo_financial_ledger
       SET payment_method = 'CARD',
           payment_status = 'FAILED',
           payment_reference = p_external_event_id,
           provider = 'PAYMOB',
           provider_transaction_id = p_provider_transaction_id,
           payment_confirmed_at = NULL,
           updated_at = now()
     WHERE id = p_ledger_id
       AND payment_status = 'PENDING'
    RETURNING * INTO v_ledger;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_STATE_RACE';
  END IF;

  -- Provider event and financial state commit or roll back together.
  -- provider_intent_id remains the original Paymob intention ID.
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
  RETURNING id INTO v_event_id;

  IF v_event_id IS NULL THEN
    SELECT *
      INTO v_existing
      FROM public.payment_provider_events
     WHERE provider = 'PAYMOB'
       AND external_event_id = p_external_event_id;
    v_existing_ledger_id := v_existing.raw_payload ->> 'ledger_id';
    IF v_existing_ledger_id IS NULL THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_REQUIRES_RECONCILIATION';
    END IF;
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
    'status', v_ledger.payment_status,
    'ride_id', v_ledger.ride_id,
    'customer_id', v_ledger.customer_id,
    'commission_rate', v_ledger.commission_rate,
    'commission_amount', v_ledger.commission_amount,
    'captain_net_amount', v_ledger.captain_net_amount,
    'settlement_status', v_ledger.settlement_status,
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
