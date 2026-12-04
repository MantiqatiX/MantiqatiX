-- Remove tenant-role inference from every database path that relies on the
-- legacy global platform-admin helper. Platform-root authority is registry-only.
-- Depends on 20261203153000_platform_admin_registry_boolean_guard.sql.
CREATE OR REPLACE FUNCTION public.mnty_can_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT public.mnty_is_registered_platform_admin();
$function$;

REVOKE ALL ON FUNCTION public.mnty_can_platform_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mnty_can_platform_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.mnty_can_platform_admin() TO authenticated;

COMMENT ON FUNCTION public.mnty_can_platform_admin() IS
  'Legacy compatibility wrapper. Platform-root authority is granted only by private.platform_admins through mnty_is_registered_platform_admin(); tenant OWNER, ADMIN, SUPER_ADMIN labels and permission JSON never grant global authority.';
