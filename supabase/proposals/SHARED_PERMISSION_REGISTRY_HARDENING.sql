-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Generated from read-only Production definitions on 2026-12-04.
-- This is a shared permission-helper alignment proposal; do not apply until
-- staging role-matrix tests and source/migration reconciliation are complete.

-- mnty_active_membership: retain self-scoped membership lookup, reject anonymous
-- sessions explicitly, and pin SECURITY DEFINER search_path to the empty string.
CREATE OR REPLACE FUNCTION public.mnty_active_membership(p_tenant_id character varying DEFAULT NULL::character varying, p_business_id uuid DEFAULT NULL::uuid, p_branch_id character varying DEFAULT NULL::character varying)
 RETURNS TABLE(membership_id character varying, tenant_id character varying, organization_id character varying, business_id uuid, branch_id character varying, role character varying, permissions jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.id,m.tenant_id,m.organization_id,m.business_id,m.branch_id,m.role,coalesce(m.permissions,'{}'::jsonb)
  from public.user_memberships m
  where auth.uid() IS NOT NULL
    and COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and m.user_id = auth.uid()
    and m.status = 'ACTIVE'
    and (p_tenant_id is null or m.tenant_id = p_tenant_id)
    and (p_business_id is null or m.business_id = p_business_id or m.business_id is null)
    and (p_branch_id is null or m.branch_id = p_branch_id or m.branch_id is null)
  order by
    case upper(m.role)
      when 'SUPER_ADMIN' then 0
      when 'OWNER' then 1
      when 'ADMIN' then 2
      when 'BUSINESS_OWNER' then 3
      when 'MANAGER' then 4
      when 'FINANCE_MANAGER' then 5
      when 'SERVICE_PROVIDER' then 6
      when 'STAFF' then 7
      else 99
    end,
    m.created_at asc
$function$;
REVOKE ALL ON FUNCTION public.mnty_active_membership(character varying,uuid,character varying) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mnty_active_membership(character varying,uuid,character varying) FROM anon;
GRANT EXECUTE ON FUNCTION public.mnty_active_membership(character varying,uuid,character varying) TO authenticated;

-- mnty_can: platform-root authority comes only from the private registry.
-- Tenant SUPER_ADMIN metadata is excluded from the tenant-permission branch.
CREATE OR REPLACE FUNCTION public.mnty_can(p_permission text, p_tenant_id character varying DEFAULT NULL::character varying, p_business_id uuid DEFAULT NULL::uuid, p_branch_id character varying DEFAULT NULL::character varying)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$

  SELECT
    auth.uid() IS NOT NULL
    AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    AND (
      public.mnty_is_registered_platform_admin()
      OR EXISTS (
        SELECT 1
        FROM public.mnty_active_membership(p_tenant_id, p_business_id, p_branch_id) AS m
        WHERE upper(m.role) <> 'SUPER_ADMIN'
          AND (
            COALESCE((m.permissions ->> p_permission)::boolean, false)
            OR case upper(m.role)
        when 'OWNER' then p_permission in (
          'admin','owner','platform','all_modules','manage_users','manage_business',
          'manage_branches','manage_catalog','manage_orders','manage_crm',
          'manage_marketing','manage_finance','manage_content','manage_reports'
        )
        when 'BUSINESS_OWNER' then p_permission in (
          'owner','manage_business','manage_branches','manage_catalog',
          'manage_orders','manage_crm','manage_marketing','manage_content','manage_reports'
        )
        when 'ADMIN' then p_permission in (
          'admin','manage_users','manage_business','manage_branches','manage_catalog',
          'manage_orders','manage_crm','manage_marketing','manage_content','manage_reports'
        )
        when 'MANAGER' then p_permission in (
          'manage_branches','manage_catalog','manage_orders','manage_crm',
          'manage_marketing','manage_content','manage_reports'
        )
        when 'FINANCE_MANAGER' then p_permission in ('manage_finance','manage_reports')
        when 'SERVICE_PROVIDER' then p_permission in (
          'provider','provider_orders','provider_profile','provider_schedule','provider_finance'
        )
        when 'STAFF' then p_permission in ('staff','manage_orders','provider_orders')
        when 'SUPPORT_MANAGER' then p_permission in ('support','manage_crm','manage_reports')
        when 'SUPPORT' then p_permission in ('support')
        when 'EMPLOYEE' then p_permission in ('employee')
        when 'CUSTOMER' then p_permission in ('customer')
        else false
      end
          )
      )
    );
$function$;
REVOKE ALL ON FUNCTION public.mnty_can(text,character varying,uuid,character varying) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mnty_can(text,character varying,uuid,character varying) FROM anon;
GRANT EXECUTE ON FUNCTION public.mnty_can(text,character varying,uuid,character varying) TO authenticated;
