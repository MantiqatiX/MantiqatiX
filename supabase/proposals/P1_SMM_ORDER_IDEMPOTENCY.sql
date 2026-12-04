-- P1 SMM order and wallet debit idempotency proposal.
-- Do not apply to Production until migration provenance is reconciled and
-- this SQL is executed against an isolated PostgreSQL environment.

BEGIN;

ALTER TABLE public.smm_orders
  ADD COLUMN IF NOT EXISTS idempotency_key text;

DO $guard$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.smm_orders'::regclass
      AND conname = 'smm_orders_idempotency_key_length_check'
  ) THEN
    ALTER TABLE public.smm_orders
      ADD CONSTRAINT smm_orders_idempotency_key_length_check
      CHECK (
        idempotency_key IS NULL
        OR length(btrim(idempotency_key)) BETWEEN 1 AND 200
      );
  END IF;
END;
$guard$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_smm_orders_user_idempotency
  ON public.smm_orders (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

-- The wallet row lock serializes debits for one user; this unique index is
-- the final database-level guard against duplicate debit references.
CREATE UNIQUE INDEX IF NOT EXISTS uq_smm_wallet_transactions_user_reference_debit
  ON public.smm_wallet_transactions (user_id, reference_id)
  WHERE reference_id IS NOT NULL AND type = 'DEBIT';

CREATE OR REPLACE FUNCTION public.smm_debit_wallet(
  p_user uuid,
  p_amount numeric,
  p_reference uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_balance numeric;
  v_existing_amount numeric;
BEGIN
  IF p_user IS NULL OR p_reference IS NULL
     OR p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'INVALID_DEBIT_REQUEST';
  END IF;

  SELECT w.balance INTO v_balance
  FROM public.smm_wallets AS w
  WHERE w.user_id = p_user
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  SELECT t.amount INTO v_existing_amount
  FROM public.smm_wallet_transactions AS t
  WHERE t.user_id = p_user
    AND t.reference_id = p_reference
    AND t.type = 'DEBIT'
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing_amount IS DISTINCT FROM -p_amount THEN
      RAISE EXCEPTION 'WALLET_DEBIT_IDEMPOTENCY_MISMATCH';
    END IF;
    RETURN true;
  END IF;

  IF coalesce(v_balance, 0) < p_amount THEN
    RETURN false;
  END IF;

  UPDATE public.smm_wallets
  SET balance = balance - p_amount,
      updated_at = now()
  WHERE user_id = p_user;

  INSERT INTO public.smm_wallet_transactions (
    user_id, amount, type, reference_id, description
  ) VALUES (
    p_user, -p_amount, 'DEBIT', p_reference, 'SMM order'
  );

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.smm_debit_wallet(uuid, numeric, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.smm_debit_wallet(uuid, numeric, uuid)
  TO service_role;

COMMIT;
