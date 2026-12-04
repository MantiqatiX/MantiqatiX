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

-- Keep the existing success processor on a trusted search_path without pg_temp.
ALTER FUNCTION public.process_verified_provider_payment(
  character varying, character varying, character varying, character varying,
  character varying, character varying, boolean, numeric, character varying, numeric
) SET search_path TO 'pg_catalog, public, auth';

-- Failure callbacks also need an atomic event + intent transition. The previous
-- Edge Function inserted the event and updated the intent in separate requests,
-- so a retry could return idempotent success while the intent remained PENDING.
CREATE OR REPLACE FUNCTION public.process_failed_provider_payment(
  p_event_id character varying,
  p_tenant_id character varying,
  p_provider character varying,
  p_external_event_id character varying,
  p_payment_intent_id character varying,
  p_event_type character varying,
  p_signature_verified boolean,
  p_provider_confirmed_amount numeric,
  p_provider_confirmed_currency character varying,
  p_raw_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_intent public.payment_intents%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_existing_event public.payment_provider_events%ROWTYPE;
  v_now timestamptz := pg_catalog.now();
  v_transitioned boolean := false;
BEGIN
  IF p_signature_verified IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'WEBHOOK_SIGNATURE_NOT_VERIFIED';
  END IF;
  IF p_provider <> 'PAYMOB' OR p_event_type <> 'TRANSACTION' THEN
    RAISE EXCEPTION 'UNSUPPORTED_PROVIDER_EVENT';
  END IF;
  IF NULLIF(p_event_id, '') IS NULL
     OR NULLIF(p_tenant_id, '') IS NULL
     OR NULLIF(p_provider, '') IS NULL
     OR NULLIF(p_external_event_id, '') IS NULL
     OR NULLIF(p_payment_intent_id, '') IS NULL
     OR NULLIF(p_event_type, '') IS NULL
     OR p_provider_confirmed_amount IS NULL
     OR p_provider_confirmed_amount <= 0
     OR NULLIF(p_provider_confirmed_currency, '') IS NULL
     OR p_raw_payload IS NULL THEN
    RAISE EXCEPTION 'INVALID_PROVIDER_EVENT';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_provider || ':' || p_external_event_id, 0)
  );

  SELECT * INTO v_intent
  FROM public.payment_intents
  WHERE id = p_payment_intent_id::uuid
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PAYMENT_INTENT_NOT_FOUND'; END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = v_intent.order_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;

  IF v_intent.tenant_id::text <> p_tenant_id::text
     OR v_order.tenant_id::text <> p_tenant_id::text
     OR v_intent.provider <> p_provider THEN
    RAISE EXCEPTION 'TENANT_OR_PROVIDER_MISMATCH';
  END IF;
  IF v_intent.pricing_hash IS NULL OR v_order.pricing_hash IS NULL
     OR v_intent.pricing_hash <> v_order.pricing_hash
     OR v_intent.pricing_version IS DISTINCT FROM v_order.pricing_version
     OR v_order.pricing_authority IS NULL THEN
    RAISE EXCEPTION 'PRICING_BINDING_MISMATCH';
  END IF;
  IF v_intent.amount <> v_order.total
     OR v_intent.currency <> v_order.currency
     OR p_provider_confirmed_amount <> v_order.total
     OR pg_catalog.upper(pg_catalog.btrim(p_provider_confirmed_currency)) <> pg_catalog.upper(pg_catalog.btrim(v_order.currency)) THEN
    RAISE EXCEPTION 'PROVIDER_FINANCIAL_MISMATCH';
  END IF;

  SELECT * INTO v_existing_event
  FROM public.payment_provider_events
  WHERE provider = p_provider AND external_event_id = p_external_event_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing_event.payment_intent_id::text IS DISTINCT FROM p_payment_intent_id::text
       OR v_existing_event.tenant_id IS DISTINCT FROM p_tenant_id
       OR v_existing_event.event_type IS DISTINCT FROM p_event_type
       OR v_existing_event.signature_verified IS DISTINCT FROM true
       OR v_existing_event.status IS DISTINCT FROM 'FAILED' THEN
      RAISE EXCEPTION 'EXTERNAL_EVENT_REPLAY_MISMATCH';
    END IF;
  ELSE
    INSERT INTO public.payment_provider_events(
      id, tenant_id, provider, event_type, payment_intent_id,
      external_event_id, status, signature_verified, raw_payload, processed_at
    ) VALUES (
      p_event_id, p_tenant_id, p_provider, p_event_type, p_payment_intent_id,
      p_external_event_id, 'FAILED', true, p_raw_payload, v_now
    )
    ON CONFLICT (provider, external_event_id) DO NOTHING;

    IF NOT FOUND THEN
      SELECT * INTO v_existing_event
      FROM public.payment_provider_events
      WHERE provider = p_provider AND external_event_id = p_external_event_id
      FOR UPDATE;
      IF v_existing_event.payment_intent_id::text <> p_payment_intent_id::text
         OR v_existing_event.tenant_id <> p_tenant_id
         OR v_existing_event.event_type <> p_event_type
         OR v_existing_event.signature_verified IS DISTINCT FROM true
         OR v_existing_event.status <> 'FAILED' THEN
        RAISE EXCEPTION 'EXTERNAL_EVENT_REPLAY_MISMATCH';
      END IF;
    END IF;
  END IF;

  IF v_intent.status IN ('CREATED', 'PENDING') THEN
    UPDATE public.payment_intents
    SET status = 'FAILED', updated_at = v_now
    WHERE id = v_intent.id AND status IN ('CREATED', 'PENDING')
    RETURNING * INTO v_intent;
    v_transitioned := FOUND;
  ELSIF v_intent.status IS NULL OR v_intent.status NOT IN ('FAILED', 'SUCCEEDED') THEN
    RAISE EXCEPTION 'INVALID_PAYMENT_STATE';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'status', v_intent.status,
    'idempotent', NOT v_transitioned,
    'already_final', NOT v_transitioned,
    'transitioned', v_transitioned,
    'payment_intent_id', v_intent.id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.process_failed_provider_payment(
  character varying, character varying, character varying, character varying,
  character varying, character varying, boolean, numeric, character varying, jsonb
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_failed_provider_payment(
  character varying, character varying, character varying, character varying,
  character varying, character varying, boolean, numeric, character varying, jsonb
) TO service_role;
