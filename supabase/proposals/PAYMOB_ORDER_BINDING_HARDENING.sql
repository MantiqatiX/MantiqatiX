-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION
-- Bind digital-page payment finalization to Paymob's signed order ID.
-- Preserve the old RPC signature only as a revoked compatibility tombstone.

BEGIN;

CREATE OR REPLACE FUNCTION public.finalize_digital_page_payment_intent_backend(
  p_order_id uuid,
  p_user_id uuid,
  p_claim_token text,
  p_provider_intent_id text,
  p_provider_order_id text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR p_user_id IS NULL
     OR auth.uid() <> p_user_id
     OR (auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'false' THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF NULLIF(pg_catalog.btrim(p_provider_intent_id), '') IS NULL
     OR NULLIF(pg_catalog.btrim(p_provider_order_id), '') IS NULL
     OR p_provider_order_id !~ '^[1-9][0-9]{0,19}$' THEN
    RAISE EXCEPTION 'PAYMOB_ORDER_BINDING_REQUIRED';
  END IF;

  UPDATE public.digital_page_orders
  SET provider = 'PAYMOB',
      provider_intent_id = p_provider_intent_id,
      provider_order_id = p_provider_order_id,
      payment_status = 'PENDING',
      metadata = COALESCE(metadata, '{}'::jsonb) - 'payment_intent_claim',
      updated_at = pg_catalog.now()
  WHERE id = p_order_id
    AND user_id = p_user_id
    AND provider_intent_id IS NULL
    AND provider_order_id IS NULL
    AND payment_status = 'PENDING'
    AND metadata -> 'payment_intent_claim' ->> 'token' = p_claim_token;

  IF FOUND THEN
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$function$;

REVOKE ALL ON FUNCTION public.finalize_digital_page_payment_intent_backend(uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.finalize_digital_page_payment_intent_backend(uuid, uuid, text, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_digital_page_payment_intent_backend(uuid, uuid, text, text, text)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.process_failed_provider_payment(
  p_event_id text,
  p_payment_intent_id text,
  p_provider_order_id text,
  p_provider_confirmed_amount numeric,
  p_provider_confirmed_currency text,
  p_raw_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_intent public.payment_intents%ROWTYPE;
  v_existing_event public.payment_provider_events%ROWTYPE;
  v_inserted integer := 0;
  v_event_exists boolean := false;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'SERVICE_ROLE_REQUIRED';
  END IF;

  IF NULLIF(pg_catalog.btrim(p_event_id), '') IS NULL
     OR NULLIF(pg_catalog.btrim(p_payment_intent_id), '') IS NULL
     OR NULLIF(pg_catalog.btrim(p_provider_order_id), '') IS NULL
     OR p_provider_order_id !~ '^[1-9][0-9]{0,19}BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.mantigo_financial_ledger
    WHERE NULLIF(metadata ->> 'paymob_intention_order_id', '') IS NOT NULL
    GROUP BY metadata ->> 'paymob_intention_order_id'
    HAVING pg_catalog.count(*) > 1
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_MANTIGO_PAYMOB_ORDER_IDS';
  END IF;
END;
$paymob_order_id_preflight$;

CREATE UNIQUE INDEX IF NOT EXISTS mantigo_financial_ledger_paymob_order_id_uidx
  ON public.mantigo_financial_ledger ((metadata ->> 'paymob_intention_order_id'))
  WHERE NULLIF(metadata ->> 'paymob_intention_order_id', '') IS NOT NULL;

COMMIT;

     OR p_provider_confirmed_amount IS NULL
     OR p_provider_confirmed_amount <= 0
     OR NULLIF(pg_catalog.btrim(p_provider_confirmed_currency), '') IS NULL
     OR pg_catalog.char_length(pg_catalog.btrim(p_provider_confirmed_currency)) <> 3 THEN
    RAISE EXCEPTION 'INVALID_FAILED_PAYMENT_EVENT';
  END IF;

  SELECT *
  INTO v_intent
  FROM public.payment_intents
  WHERE id = p_payment_intent_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT_INTENT_NOT_FOUND';
  END IF;

  IF v_intent.provider IS DISTINCT FROM 'PAYMOB'
     OR v_intent.provider_order_id IS DISTINCT FROM p_provider_order_id THEN
    RAISE EXCEPTION 'PAYMENT_ORDER_BINDING_MISMATCH';
  END IF;

  IF pg_catalog.abs(v_intent.amount - p_provider_confirmed_amount) > 0.01
     OR pg_catalog.upper(v_intent.currency) <> pg_catalog.upper(p_provider_confirmed_currency) THEN
    RAISE EXCEPTION 'PAYMENT_AMOUNT_OR_CURRENCY_MISMATCH';
  END IF;

  SELECT *
  INTO v_existing_event
  FROM public.payment_provider_events
  WHERE provider = 'PAYMOB'
    AND external_event_id = p_event_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing_event.payment_intent_id IS DISTINCT FROM p_payment_intent_id
       OR v_existing_event.signature_verified IS NOT TRUE THEN
      RAISE EXCEPTION 'PAYMOB_EVENT_ID_REUSED';
    END IF;
    IF v_existing_event.status NOT IN ('RECEIVED', 'FAILED') THEN
      RAISE EXCEPTION 'PAYMOB_EVENT_STATE_NOT_FAILABLE';
    END IF;
    v_event_exists := true;
  ELSE
    INSERT INTO public.payment_provider_events (
      id, tenant_id, provider, event_type, payment_intent_id,
      external_event_id, status, signature_verified, raw_payload, processed_at
    )
    VALUES (
      pg_catalog.gen_random_uuid()::text,
      v_intent.tenant_id,
      'PAYMOB',
      'TRANSACTION',
      p_payment_intent_id,
      p_event_id,
      'FAILED',
      true,
      COALESCE(p_raw_payload, '{}'::jsonb),
      pg_catalog.now()
    )
    ON CONFLICT (provider, external_event_id) DO NOTHING;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;

    IF v_inserted = 0 THEN
      SELECT *
      INTO v_existing_event
      FROM public.payment_provider_events
      WHERE provider = 'PAYMOB'
        AND external_event_id = p_event_id
      FOR UPDATE;

      IF NOT FOUND
         OR v_existing_event.payment_intent_id IS DISTINCT FROM p_payment_intent_id
         OR v_existing_event.signature_verified IS NOT TRUE THEN
        RAISE EXCEPTION 'PAYMOB_EVENT_ID_REUSED';
      END IF;
      v_event_exists := true;
    END IF;
  END IF;

  IF v_intent.status = 'SUCCEEDED' THEN
    RAISE EXCEPTION 'CANNOT_DOWNGRADE_SUCCEEDED_PAYMENT';
  END IF;

  IF v_event_exists THEN
    UPDATE public.payment_provider_events
    SET status = 'FAILED',
        signature_verified = true,
        raw_payload = COALESCE(p_raw_payload, '{}'::jsonb),
        processed_at = pg_catalog.now()
    WHERE provider = 'PAYMOB'
      AND external_event_id = p_event_id
      AND payment_intent_id = p_payment_intent_id;
  END IF;

  IF v_intent.status = 'FAILED' THEN
    RETURN pg_catalog.jsonb_build_object('ok', true, 'status', 'FAILED', 'idempotent', true);
  END IF;

  IF v_intent.status NOT IN ('CREATED', 'PENDING', 'REQUIRES_ACTION') THEN
    RAISE EXCEPTION 'PAYMENT_INTENT_STATE_NOT_FAILABLE';
  END IF;

  UPDATE public.payment_intents
  SET status = 'FAILED',
      updated_at = pg_catalog.now()
  WHERE id = p_payment_intent_id
    AND provider = 'PAYMOB'
    AND provider_order_id = p_provider_order_id;

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'status', 'FAILED',
    'idempotent', v_event_exists
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.process_failed_provider_payment(text, text, text, numeric, text, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.process_failed_provider_payment(text, text, text, numeric, text, jsonb)
  TO service_role;

DO $paymob_order_id_preflight$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.mantigo_financial_ledger
    WHERE NULLIF(metadata ->> 'paymob_intention_order_id', '') IS NOT NULL
    GROUP BY metadata ->> 'paymob_intention_order_id'
    HAVING pg_catalog.count(*) > 1
  ) THEN
    RAISE EXCEPTION 'DUPLICATE_MANTIGO_PAYMOB_ORDER_IDS';
  END IF;
END;
$paymob_order_id_preflight$;

CREATE UNIQUE INDEX IF NOT EXISTS mantigo_financial_ledger_paymob_order_id_uidx
  ON public.mantigo_financial_ledger ((metadata ->> 'paymob_intention_order_id'))
  WHERE NULLIF(metadata ->> 'paymob_intention_order_id', '') IS NOT NULL;

COMMIT;
