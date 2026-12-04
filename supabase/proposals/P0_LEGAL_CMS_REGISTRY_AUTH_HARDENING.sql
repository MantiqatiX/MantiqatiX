-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P0: Restrict global legal document administration to registered platform
-- admins or an explicitly scoped LEGAL_ADMIN in MNTY-PLATFORM.
-- Production evidence reviewed 2026-12-04:
--   * legal-cms currently accepts SUPER_ADMIN, ADMIN or LEGAL_ADMIN from any
--     active user_memberships row, without tenant/business/branch scope.
--   * private.legal_is_admin(uuid) repeats the same broad role check and is
--     called by legal_publish_version, legal_suspend_document,
--     legal_update_document and legal_update_draft_version.
-- This proposal makes the database authorization match the Edge Function gate.
-- Reconcile migration history and test the registered platform admin plus
-- explicitly scoped LEGAL_ADMIN on staging before promotion.

CREATE OR REPLACE FUNCTION private.legal_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    EXISTS (
      SELECT 1
        FROM private.platform_admins AS platform_admin
       WHERE platform_admin.user_id = (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1
        FROM public.user_memberships AS membership
       WHERE membership.user_id = (SELECT auth.uid())
         AND membership.status = 'ACTIVE'
         AND membership.tenant_id = 'MNTY-PLATFORM'
         AND membership.business_id IS NULL
         AND membership.branch_id IS NULL
         AND upper(membership.role::text) = 'LEGAL_ADMIN'
    );
$function$;

CREATE OR REPLACE FUNCTION private.legal_is_admin(p_user_id uuid DEFAULT NULL::uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    EXISTS (
      SELECT 1
        FROM private.platform_admins AS platform_admin
       WHERE platform_admin.user_id = coalesce(p_user_id, (SELECT auth.uid()))
    )
    OR EXISTS (
      SELECT 1
        FROM public.user_memberships AS membership
       WHERE membership.user_id = coalesce(p_user_id, (SELECT auth.uid()))
         AND membership.status = 'ACTIVE'
         AND membership.tenant_id = 'MNTY-PLATFORM'
         AND membership.business_id IS NULL
         AND membership.branch_id IS NULL
         AND upper(membership.role::text) = 'LEGAL_ADMIN'
    );
$function$;

COMMENT ON FUNCTION private.legal_is_admin(uuid) IS
  'Global legal document administration is limited to private platform registry members or explicitly scoped MNTY-PLATFORM LEGAL_ADMIN memberships. Generic tenant ADMIN and SUPER_ADMIN membership metadata is not accepted.';

COMMENT ON FUNCTION private.legal_is_admin() IS
  'No-argument legal administration helper uses auth.uid() and allows only private platform registry members or explicitly scoped MNTY-PLATFORM LEGAL_ADMIN memberships.';
