-- Expose a minimal, registry-only platform-root authorization check.
-- This must be applied before deploying the API candidate that calls it.
CREATE OR REPLACE FUNCTION public.mnty_is_registered_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    auth.uid() IS NOT NULL
    AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    AND EXISTS (
      SELECT 1
      FROM private.platform_admins AS platform_admin
      WHERE platform_admin.user_id = auth.uid()
    );
$function$;

REVOKE ALL ON FUNCTION public.mnty_is_registered_platform_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mnty_is_registered_platform_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.mnty_is_registered_platform_admin() TO authenticated;

COMMENT ON FUNCTION public.mnty_is_registered_platform_admin() IS
  'Returns true only when auth.uid() exists in private.platform_admins; does not infer platform authority from tenant roles or permissions.';
