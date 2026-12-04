-- Review-only proposal. Do not apply until migration provenance is restored
-- and Paymob callback tests pass in an isolated non-production environment.
--
-- The current paymob-webhook writes payment_provider_events and then updates
-- mantigo_financial_ledger in separate REST calls. A failure between them
-- permanently turns a retry into an idempotent no-op. This function makes the
-- event insert and ledger transition one PostgreSQL transaction.
CREATE OR REPLACE FUNCTION public.process_verified_mantigo_payment_backend(
  p_event_id text,
  p_ledger_id text,
  p_external_event_id text,
  p_status text,
  p_signature_verified boolean,
  p_amount numeric,
  p_currency text,
  p_provider_transaction_id text,
  p_raw_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_ledger public.mantigo_financial_ledger%ROWTYPE;
  v_existing public.payment_provider_events%ROWTYPE;
  v_next_status text;
BEGIN
  IF coalesce(p_signature_verified, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'MANTIGO_PROVIDER_SIGNATURE_REQUIRED';
  END IF;
  IF nullif(trim(p_event_id), '') IS NULL
     OR nullif(trim(p_ledger_id), '') IS NULL
     OR nullif(trim(p_external_event_id), '') IS NULL THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_EVENT_FIELDS_REQUIRED';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('PAID', 'FAILED') THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_STATUS_INVALID';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0
     OR nullif(trim(p_currency), '') IS NULL
     OR nullif(trim(p_provider_transaction_id), '') IS NULL THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_AMOUNT_CURRENCY_INVALID';
  END IF;

  SELECT * INTO v_ledger
  FROM public.mantigo_financial_ledger
  WHERE id = p_ledger_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'MANTIGO_LEDGER_NOT_FOUND';
  END IF;

  IF abs(v_ledger.gross_amount - p_amount) > 0.01
     OR upper(v_ledger.currency) <> upper(p_currency) THEN
    RAISE EXCEPTION 'MANTIGO_AMOUNT_CURRENCY_MISMATCH';
  END IF;
  IF v_ledger.provider IS NOT NULL AND upper(v_ledger.provider) <> 'PAYMOB' THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_PROVIDER_MISMATCH';
  END IF;

  SELECT * INTO v_existing
  FROM public.payment_provider_events
  WHERE provider = 'PAYMOB'
    AND external_event_id = p_external_event_id;
  IF FOUND THEN
    IF v_existing.payment_intent_id IS DISTINCT FROM p_ledger_id
       OR v_existing.event_type <> 'MANTIGO_RIDE_PAYMENT'
       OR v_existing.signature_verified IS NOT TRUE THEN
      RAISE EXCEPTION 'MANTIGO_PAYMENT_EVENT_REPLAY_MISMATCH';
    END IF;

    -- Repair the legacy split-write failure: older webhook code could commit
    -- the provider event and fail before updating the ledger. Reconcile only
    -- a still-PENDING ledger from the already signature-verified event status.
    IF v_ledger.payment_status = 'PENDING'
       AND v_existing.status IN ('PAID', 'FAILED') THEN
      UPDATE public.mantigo_financial_ledger
      SET payment_status = v_existing.status,
          payment_reference = p_external_event_id,
          provider = 'PAYMOB',
          provider_transaction_id = p_provider_transaction_id,
          payment_confirmed_at = CASE WHEN v_existing.status = 'PAID' THEN now() ELSE NULL END,
          updated_at = now()
      WHERE id = p_ledger_id
        AND payment_status = 'PENDING';
      SELECT * INTO v_ledger
      FROM public.mantigo_financial_ledger
      WHERE id = p_ledger_id;
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'payment_status', v_ledger.payment_status
    );
  END IF;

  IF v_ledger.payment_status <> 'PENDING' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_final', true,
      'payment_status', v_ledger.payment_status
    );
  END IF;

  v_next_status := p_status;
  INSERT INTO public.payment_provider_events(
    id, tenant_id, provider, event_type, payment_intent_id,
    external_event_id, status, signature_verified, raw_payload, processed_at
  ) VALUES (
    p_event_id, 'MNTY-PLATFORM', 'PAYMOB', 'MANTIGO_RIDE_PAYMENT',
    p_ledger_id, p_external_event_id, v_next_status, true,
    coalesce(p_raw_payload, '{}'::jsonb), now()
  );

  UPDATE public.mantigo_financial_ledger
  SET payment_status = v_next_status,
      payment_reference = p_external_event_id,
      provider = 'PAYMOB',
      provider_transaction_id = p_provider_transaction_id,
      payment_confirmed_at = CASE WHEN v_next_status = 'PAID' THEN now() ELSE NULL END,
      updated_at = now()
  WHERE id = p_ledger_id
    AND payment_status = 'PENDING';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MANTIGO_PAYMENT_STATE_CHANGED';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'already_final', false,
    'payment_status', v_next_status,
    'ride_id', v_ledger.ride_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.process_verified_mantigo_payment_backend(text,text,text,text,boolean,numeric,text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_verified_mantigo_payment_backend(text,text,text,text,boolean,numeric,text,text,jsonb) TO service_role;
