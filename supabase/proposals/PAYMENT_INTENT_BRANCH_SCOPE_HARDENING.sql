-- Review-only proposal. Preserve the existing customer/finance rules while
-- enforcing both business and branch membership scope for non-customer actors.
ALTER FUNCTION public.create_payment_intent_backend(
  character varying, uuid, numeric, character varying,
  character varying, character varying, character varying
) SET search_path TO 'pg_catalog, public, auth';

CREATE OR REPLACE FUNCTION public.create_payment_intent_backend(
  p_tenant_id character varying,
  p_order_id uuid,
  p_amount numeric,
  p_currency character varying,
  p_provider character varying,
  p_payment_method character varying,
  p_idempotency_key character varying
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog, public, auth'
AS $function$
DECLARE
  v_id varchar;
  v_order public.orders%rowtype;
  v_uid uuid := auth.uid();
  v_existing public.payment_intents%rowtype;
BEGIN
  IF v_uid IS NULL OR COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  IF p_tenant_id IS NULL OR length(trim(p_tenant_id)) = 0 THEN
    RAISE EXCEPTION 'INVALID_TENANT';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND'; END IF;
  IF v_order.tenant_id <> p_tenant_id THEN RAISE EXCEPTION 'TENANT_MISMATCH'; END IF;

  -- Marketplace customers may pay their own order across provider tenants.
  -- Non-customer actors must have active membership in the exact business/branch.
  IF v_order.customer_id IS DISTINCT FROM v_uid
     AND NOT EXISTS (
       SELECT 1 FROM public.user_memberships m
       WHERE m.user_id = v_uid
         AND m.tenant_id = p_tenant_id
         AND m.status = 'ACTIVE'
         AND (m.business_id = v_order.business_id OR m.business_id IS NULL)
         AND (m.branch_id IS NULL OR m.branch_id = v_order.branch_id)
     )
  THEN
    RAISE EXCEPTION 'TENANT_ACCESS_DENIED';
  END IF;

  IF v_order.customer_id IS NOT NULL AND v_order.customer_id <> v_uid
     AND NOT EXISTS (
       SELECT 1 FROM public.user_memberships m
       WHERE m.user_id = v_uid
         AND m.tenant_id = p_tenant_id
         AND m.status = 'ACTIVE'
         AND m.role IN ('OWNER', 'ADMIN', 'MANAGER', 'FINANCE', 'ACCOUNTANT', 'FINANCE_MANAGER')
         AND (m.business_id = v_order.business_id OR m.business_id IS NULL)
         AND (m.branch_id IS NULL OR m.branch_id = v_order.branch_id)
     )
  THEN
    RAISE EXCEPTION 'ORDER_ACCESS_DENIED';
  END IF;

  IF v_order.pricing_hash IS NULL OR v_order.pricing_version IS NULL OR v_order.pricing_authority IS NULL THEN
    RAISE EXCEPTION 'PRICING_SNAPSHOT_REQUIRED';
  END IF;
  IF v_order.total_amount IS NULL OR v_order.total IS NULL
     OR p_amount IS NULL OR p_amount <= 0
     OR abs(p_amount - v_order.total_amount) > 0.01
     OR abs(p_amount - v_order.total) > 0.01 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT';
  END IF;
  IF upper(COALESCE(p_currency, '')) <> upper(v_order.currency) THEN RAISE EXCEPTION 'INVALID_CURRENCY'; END IF;
  IF p_provider IS NULL OR length(trim(p_provider)) = 0 THEN RAISE EXCEPTION 'INVALID_PROVIDER'; END IF;
  IF p_payment_method IS NULL OR length(trim(p_payment_method)) = 0 THEN RAISE EXCEPTION 'INVALID_PAYMENT_METHOD'; END IF;
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) = 0 OR length(p_idempotency_key) > 128 THEN
    RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_tenant_id || ':' || trim(p_idempotency_key), 0)
  );

  SELECT * INTO v_existing
  FROM public.payment_intents
  WHERE tenant_id = p_tenant_id AND idempotency_key = trim(p_idempotency_key)
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.order_id IS DISTINCT FROM p_order_id
       OR v_existing.amount IS NULL OR abs(v_existing.amount - v_order.total_amount) > 0.01
       OR upper(COALESCE(v_existing.currency, '')) <> upper(v_order.currency)
       OR v_existing.provider IS DISTINCT FROM p_provider
       OR v_existing.payment_method IS DISTINCT FROM p_payment_method
       OR v_existing.pricing_version IS DISTINCT FROM v_order.pricing_version
       OR v_existing.pricing_hash IS DISTINCT FROM v_order.pricing_hash
    THEN RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT'; END IF;

    IF v_existing.status IN ('CREATED', 'PENDING')
       AND upper(COALESCE(v_order.status, '')) NOT IN ('PENDING', 'CREATED') THEN
      RAISE EXCEPTION 'ORDER_NOT_PAYABLE';
    END IF;

    RETURN jsonb_build_object(
      'id', v_existing.id, 'status', v_existing.status, 'amount', v_existing.amount,
      'currency', v_existing.currency, 'pricing_version', v_existing.pricing_version,
      'pricing_hash', v_existing.pricing_hash, 'idempotent', true
    );
  END IF;

  IF upper(COALESCE(v_order.status, '')) NOT IN ('PENDING', 'CREATED') THEN
    RAISE EXCEPTION 'ORDER_NOT_PAYABLE';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.tenant_payment_methods tpm
    WHERE tpm.tenant_id = p_tenant_id
      AND tpm.provider = p_provider
      AND tpm.payment_method = p_payment_method
      AND tpm.is_enabled IS TRUE
  ) THEN
    RAISE EXCEPTION 'PAYMENT_METHOD_NOT_ENABLED';
  END IF;

  INSERT INTO public.payment_intents(
    id, tenant_id, order_id, amount, currency, status, provider, payment_method,
    idempotency_key, pricing_version, pricing_hash
  )
  VALUES(
    gen_random_uuid()::text, p_tenant_id, p_order_id, v_order.total_amount, v_order.currency,
    'CREATED', p_provider, p_payment_method, trim(p_idempotency_key),
    v_order.pricing_version, v_order.pricing_hash
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'id', v_id, 'status', 'CREATED', 'amount', v_order.total_amount,
    'currency', v_order.currency, 'pricing_version', v_order.pricing_version,
    'pricing_hash', v_order.pricing_hash, 'idempotent', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_payment_intent_backend(
  character varying, uuid, numeric, character varying,
  character varying, character varying, character varying
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_payment_intent_backend(
  character varying, uuid, numeric, character varying,
  character varying, character varying, character varying
) TO authenticated;
