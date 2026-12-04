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
