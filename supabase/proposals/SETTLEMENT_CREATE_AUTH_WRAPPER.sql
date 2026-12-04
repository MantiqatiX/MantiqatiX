-- Review-only proposal: expose pending settlement creation through an
-- authenticated wrapper. The underlying SECURITY DEFINER RPC remains unexposed.
BEGIN;

ALTER FUNCTION public.create_settlement_backend(
  character varying, character varying, character varying, character varying,
  numeric, numeric, numeric, numeric, character varying, character varying
) SET search_path TO 'pg_catalog, public, auth';

CREATE OR REPLACE FUNCTION public.create_settlement_authenticated(
  p_id character varying,
  p_tenant_id character varying,
  p_beneficiary_type character varying,
  p_beneficiary_id character varying,
  p_gross numeric,
  p_platform_fee numeric,
  p_net numeric,
  p_voucher numeric,
  p_channel character varying,
  p_reference_id character varying
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  PERFORM public.assert_financial_membership(p_tenant_id);
  RETURN public.create_settlement_backend(
    p_id, p_tenant_id, p_beneficiary_type, p_beneficiary_id,
    p_gross, p_platform_fee, p_net, p_voucher, p_channel, p_reference_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_settlement_authenticated(
  character varying, character varying, character varying, character varying,
  numeric, numeric, numeric, numeric, character varying, character varying
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_settlement_authenticated(
  character varying, character varying, character varying, character varying,
  numeric, numeric, numeric, numeric, character varying, character varying
) TO authenticated;

COMMIT;
