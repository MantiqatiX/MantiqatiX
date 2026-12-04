-- Review-only proposal: make the Paymob Mantigo payment event and ledger
-- transition one atomic database transaction. This also repairs retries for
-- events that the old Edge Function persisted before a failed ledger update.
CREATE OR REPLACE FUNCTION public.process_verified_mantigo_payment(
  p_event_id character varying,
  p_external_event_id character varying,
  p_ledger_id text,
  p_provider_transaction_id text,
  p_amount numeric,
  p_currency text,
  p_success boolean,
  p_signature_verified boolean,
  p_raw_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_ledger public.mantigo_financial_ledger%ROWTYPE;
  v_existing_event public.payment_provider_events%ROWTYPE;
  v_target_status text := CASE WHEN p_success THEN 'PAID' ELSE 'FAILED' END;
  v_now timestamptz := pg_catalog.now();
  v_transitioned boolean := false;
BEGIN
  IF p_signature_verified IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'PROVIDER_SIGNATURE_REQUIRED';
  END IF;
  IF p_success IS NULL
     OR NULLIF(p_event_id, '') IS NULL
     OR NULLIF(p_external_event_id, '') IS NULL
     OR NULLIF(p_ledger_id, '') IS NULL
     OR NULLIF(p_provider_transaction_id, '') IS NULL
     OR p_amount IS NULL OR p_amount <= 0
     OR NULLIF(pg_catalog.upper(pg_catalog.btrim(p_currency)), '') IS NULL
     OR p_raw_payload IS NULL THEN
    RAISE EXCEPTION 'INVALID_PROVIDER_EVENT';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('PAYMOB:' || p_external_event_id, 0)
  );

  SELECT * INTO v_ledger
  FROM public.mantigo_financial_ledger
  WHERE id = p_ledger_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'MANTIGO_LEDGER_NOT_FOUND'; END IF;

  IF pg_catalog.abs(v_ledger.gross_amount - p_amount) > 0.01
     OR pg_catalog.upper(pg_catalog.btrim(v_ledger.currency)) <> pg_catalog.upper(pg_catalog.btrim(p_currency)) THEN
    RAISE EXCEPTION 'MANTIGO_AMOUNT_CURRENCY_MISMATCH';
  END IF;

  SELECT * INTO v_existing_event
  FROM public.payment_provider_events
  WHERE provider = 'PAYMOB' AND external_event_id = p_external_event_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing_event.payment_intent_id IS DISTINCT FROM p_ledger_id
       OR v_existing_event.signature_verified IS DISTINCT FROM true
       OR v_existing_event.status IS DISTINCT FROM v_target_status THEN
      RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH';
    END IF;
  ELSE
    INSERT INTO public.payment_provider_events(
      id, tenant_id, provider, event_type, payment_intent_id,
      external_event_id, status, signature_verified, raw_payload, processed_at
    ) VALUES (
      p_event_id, 'MNTY-PLATFORM', 'PAYMOB', 'MANTIGO_RIDE_PAYMENT',
      p_ledger_id, p_external_event_id, v_target_status, true,
      p_raw_payload, v_now
    )
    ON CONFLICT (provider, external_event_id) DO NOTHING;

    IF NOT FOUND THEN
      SELECT * INTO v_existing_event
      FROM public.payment_provider_events
      WHERE provider = 'PAYMOB' AND external_event_id = p_external_event_id
      FOR UPDATE;
      IF v_existing_event.payment_intent_id IS DISTINCT FROM p_ledger_id
         OR v_existing_event.signature_verified IS DISTINCT FROM true
         OR v_existing_event.status IS DISTINCT FROM v_target_status THEN
        RAISE EXCEPTION 'MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH';
      END IF;
    END IF;
  END IF;

  IF v_ledger.payment_status = 'PENDING' THEN
    UPDATE public.mantigo_financial_ledger
    SET payment_status = v_target_status,
        payment_reference = p_external_event_id,
        provider_transaction_id = p_provider_transaction_id,
        payment_confirmed_at = CASE WHEN p_success THEN v_now ELSE NULL END,
        updated_at = v_now
    WHERE id = p_ledger_id AND payment_status = 'PENDING'
    RETURNING * INTO v_ledger;
    v_transitioned := FOUND;
  ELSIF v_ledger.payment_status IS NULL OR v_ledger.payment_status NOT IN ('PAID', 'FAILED') THEN
    RAISE EXCEPTION 'MANTIGO_LEDGER_STATE_INVALID';
  END IF;

  IF v_transitioned THEN
    INSERT INTO public.notifications(
      id, tenant_id, user_id, type, title, body, entity_type, entity_id
    ) VALUES (
      'PAYMOB-MANTIGO-' || p_event_id,
      'MNTY-PLATFORM',
      v_ledger.customer_id,
      'MANTIGO_PAYMENT',
      CASE WHEN p_success THEN 'تم تأكيد الدفع' ELSE 'تعذر تأكيد الدفع' END,
      CASE WHEN p_success THEN 'تم تأكيد الدفع الإلكتروني للرحلة.' ELSE 'تعذر تأكيد الدفع الإلكتروني للرحلة.' END,
      'MANTIGO_RIDE',
      v_ledger.ride_id
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'status', v_ledger.payment_status,
    'idempotent', NOT v_transitioned,
    'already_final', NOT v_transitioned,
    'transitioned', v_transitioned
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.process_verified_mantigo_payment(
  character varying, character varying, text, text, numeric, text, boolean, boolean, jsonb
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_verified_mantigo_payment(
  character varying, character varying, text, text, numeric, text, boolean, boolean, jsonb
) TO service_role;
