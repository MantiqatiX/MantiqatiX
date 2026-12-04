-- Review-only proposal. The Edge Function now forwards the verified user's
-- JWT and invokes this RPC with the public key, so auth.uid() is the actual actor.
CREATE OR REPLACE FUNCTION public.deactivate_business(
  p_business_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  b public.businesses%ROWTYPE;
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL OR COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO b
  FROM public.businesses
  WHERE id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'business_not_found';
  END IF;

  IF NOT public.mnty_can_platform_admin() AND NOT EXISTS (
    SELECT 1
    FROM public.user_memberships m
    WHERE m.user_id = uid
      AND m.tenant_id = b.tenant_id
      AND m.status = 'ACTIVE'
      AND (m.business_id = b.id OR m.business_id IS NULL)
      AND m.branch_id IS NULL
      AND m.role IN ('OWNER','ADMIN','MANAGER')
  ) THEN
    RAISE EXCEPTION 'business_deactivation_forbidden';
  END IF;

  UPDATE public.businesses
  SET status = 'SUSPENDED',
      settings = jsonb_set(
        COALESCE(settings, '{}'::jsonb),
        '{lifecycle}',
        jsonb_build_object(
          'status', 'SUSPENDED',
          'reason', NULLIF(trim(COALESCE(p_reason,'')), ''),
          'changed_by', uid,
          'changed_at', now()
        ),
        true
      ),
      updated_at = now()
  WHERE id = b.id;

  RETURN jsonb_build_object(
    'business_id', b.id,
    'status', 'SUSPENDED',
    'changed_at', now()
  );
END
$function$;

REVOKE ALL ON FUNCTION public.deactivate_business(uuid, text)
  FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.deactivate_business(uuid, text)
  TO authenticated;
