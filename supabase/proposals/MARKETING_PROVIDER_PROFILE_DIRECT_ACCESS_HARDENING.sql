-- Review-only proposal. Public provider discovery remains on the
-- service-role public directory Edge Function with an explicit safe projection.
-- Authenticated owners and same-tenant business/tenant-wide CRM managers retain
-- the direct RLS-scoped access required by owner and CRM workflows.
BEGIN;

DROP POLICY IF EXISTS "Public can view active marketing providers"
  ON public.marketing_provider_profiles;

-- The existing CRM policy was global: any active tenant manager could read
-- provider profiles belonging to every tenant. Scope it to the provider's
-- business tenant and to business/tenant-wide memberships. Branch-only managers
-- cannot inherit business-wide provider-profile access.
DROP POLICY IF EXISTS "CRM managers view marketing providers"
  ON public.marketing_provider_profiles;
CREATE POLICY "CRM managers view marketing providers"
  ON public.marketing_provider_profiles FOR SELECT TO authenticated
  USING (
    (
      auth.uid() IS NOT NULL
      AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
      AND EXISTS (
        SELECT 1
        FROM public.businesses b
        JOIN public.user_memberships um ON um.tenant_id = b.tenant_id
        WHERE b.id = marketing_provider_profiles.business_id
          AND um.user_id = auth.uid()
          AND um.status = 'ACTIVE'
          AND upper(COALESCE(um.role, '')) = ANY (
            ARRAY['SUPER_ADMIN','ADMIN','OWNER','MANAGER','BUSINESS_OWNER']::text[]
          )
          AND um.branch_id IS NULL
          AND (um.business_id IS NULL OR um.business_id = b.id)
      )
    )
    OR public.mnty_can_platform_admin()
  );

-- Keep the authenticated SELECT grant so existing owner and CRM RLS policies
-- continue to work. Anonymous users have no direct base-table read path.
REVOKE SELECT ON TABLE public.marketing_provider_profiles FROM anon;
GRANT SELECT ON TABLE public.marketing_provider_profiles TO authenticated;

COMMIT;
