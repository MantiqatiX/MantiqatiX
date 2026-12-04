BEGIN;
-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Production read-only audit found preview_commission_backend is SECURITY
-- DEFINER and authenticated-callable, but authorizes only by tenant finance
-- role and does not bind that role to p_business_id.

CREATE OR REPLACE FUNCTION private.mnty_assert_commission_business_scope(
  p_tenant_id character varying,
  p_business_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR (auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'false' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'CONFIRMED_USER_REQUIRED';
  END IF;
  IF p_tenant_id IS NULL OR btrim(p_tenant_id) = '' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'TENANT_SCOPE_REQUIRED';
  END IF;
  IF p_business_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = p_business_id AND b.tenant_id = p_tenant_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'BUSINESS_SCOPE_DENIED';
  END IF;
  IF public.mnty_is_registered_platform_admin() THEN RETURN; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_memberships m
    WHERE m.user_id = auth.uid()
      AND m.tenant_id = p_tenant_id
      AND m.status = 'ACTIVE'
      AND (
        (
          m.business_id IS NULL AND m.branch_id IS NULL
          AND upper(m.role::text) IN ('OWNER','ADMIN','ACCOUNTANT','FINANCE_MANAGER','FINANCE')
        )
        OR
        (
          p_business_id IS NOT NULL
          AND m.business_id = p_business_id
          AND m.branch_id IS NULL
          AND upper(m.role::text) IN ('BUSINESS_OWNER','OWNER','ADMIN','ACCOUNTANT','FINANCE_MANAGER','FINANCE')
        )
      )
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'FINANCE_BUSINESS_SCOPE_DENIED';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION private.mnty_assert_commission_business_scope(character varying, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.mnty_assert_commission_business_scope(character varying, uuid) FROM anon;
REVOKE ALL ON FUNCTION private.mnty_assert_commission_business_scope(character varying, uuid) FROM authenticated;

CREATE OR REPLACE FUNCTION public.preview_commission_backend(
  p_tenant_id character varying,
  p_business_id uuid,
  p_module_id character varying,
  p_gross_amount numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  r public.commission_rules%ROWTYPE;
  v_commission numeric;
  v_net numeric;
BEGIN
  PERFORM private.mnty_assert_commission_business_scope(p_tenant_id, p_business_id);
  IF p_gross_amount IS NULL OR p_gross_amount < 0 THEN
    RAISE EXCEPTION 'INVALID_GROSS_AMOUNT';
  END IF;
  SELECT * INTO r
  FROM public.commission_rules
  WHERE tenant_id = p_tenant_id
    AND active = true
    AND (business_id = p_business_id OR business_id IS NULL)
    AND (module_id = p_module_id OR module_id IS NULL)
  ORDER BY
    CASE WHEN business_id = p_business_id THEN 0 ELSE 1 END,
    CASE WHEN module_id = p_module_id THEN 0 ELSE 1 END,
    updated_at DESC
  LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'COMMISSION_RULE_NOT_CONFIGURED'; END IF;
  IF upper(coalesce(r.rule_type, 'PERCENTAGE')) <> 'PERCENTAGE' THEN
    RAISE EXCEPTION 'COMMISSION_RULE_TYPE_UNSUPPORTED_FOR_ORDER_FLOW';
  END IF;
  IF coalesce(r.percentage, 0) < 0 OR coalesce(r.percentage, 0) > 100 THEN
    RAISE EXCEPTION 'COMMISSION_RULE_INVALID';
  END IF;
  v_commission := round(p_gross_amount * coalesce(r.percentage, 0) / 100, 2);
  v_net := round(p_gross_amount - v_commission, 2);
  RETURN jsonb_build_object(
    'rule_id', r.id,
    'module_id', r.module_id,
    'rate_percent', r.percentage,
    'gross_amount', p_gross_amount,
    'commission_amount', v_commission,
    'provider_net_amount', v_net
  );
END;
$function$;

COMMIT;
