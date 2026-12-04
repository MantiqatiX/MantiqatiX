-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P0: Make the legacy public.is_platform_admin() compatibility helper delegate
-- exclusively to the private platform-admin registry.
-- Production evidence reviewed 2026-12-04:
--   * Current helper returns true for any ACTIVE ADMIN or SUPER_ADMIN
--     user_memberships row, without tenant/business/branch scope.
--   * It is used by multiple SECURITY DEFINER functions, including
--     set_platform_feature_flag_backend, resolve_legacy_scope,
--     create_notification_backend, deactivate_business and legacy ERP/Indrive
--     authorization helpers.
--   * The current registry helper public.mnty_is_registered_platform_admin()
--     checks auth.uid(), rejects anonymous users and queries private.platform_admins.
-- This replacement preserves the helper signature and grants, but makes its
-- semantics registry-only. Review all dependent functions and test business
-- role paths on staging before promoting.

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  SELECT public.mnty_is_registered_platform_admin();
$function$;

COMMENT ON FUNCTION public.is_platform_admin() IS
  'Compatibility helper for platform-root checks. Platform authority is derived only from private.platform_admins through mnty_is_registered_platform_admin(); tenant ADMIN/SUPER_ADMIN membership labels are not platform-root proof.';

ROLLBACK;
