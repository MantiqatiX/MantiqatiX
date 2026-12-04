-- P1 business-deactivation auth-context repair proposal.
-- Do not apply to Production until migration provenance is reconciled and
-- the authenticated RPC path is validated in isolated PostgreSQL.

CREATE OR REPLACE FUNCTION public.deactivate_business(
  p_business_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_business public.businesses%rowtype;
  v_actor uuid := auth.uid();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
BEGIN
  IF v_actor IS NULL
     OR coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF p_business_id IS NULL OR (v_reason IS NOT NULL AND length(v_reason) > 500) THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;

  SELECT b.* INTO v_business
  FROM public.businesses AS b
  WHERE b.id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'business_not_found';
  END IF;

  IF NOT public.mnty_can_platform_admin() AND NOT EXISTS (
    SELECT 1
    FROM public.user_memberships AS m
    WHERE m.user_id = v_actor
      AND m.tenant_id = v_business.tenant_id
      AND m.status = 'ACTIVE'
      AND (m.business_id = v_business.id OR m.business_id IS NULL)
      AND upper(m.role) IN ('OWNER', 'ADMIN', 'MANAGER')
  ) THEN
    RAISE EXCEPTION 'business_deactivation_forbidden';
  END IF;

  UPDATE public.businesses
  SET status = 'SUSPENDED',
      settings = jsonb_set(
        coalesce(settings, '{}'::jsonb),
        '{lifecycle}',
        jsonb_build_object(
          'status', 'SUSPENDED',
          'reason', v_reason,
          'changed_by', v_actor,
          'changed_at', now()
        ),
        true
      ),
      updated_at = now()
  WHERE id = v_business.id;

  RETURN jsonb_build_object(
    'business_id', v_business.id,
    'status', 'SUSPENDED',
    'changed_at', now()
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.deactivate_business(uuid, text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.deactivate_business(uuid, text)
  TO authenticated;
