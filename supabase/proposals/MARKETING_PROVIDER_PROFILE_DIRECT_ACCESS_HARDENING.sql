-- Review-only proposal. The public directory is served by service-role Edge
-- Functions with explicit safe projections. Remove direct base-table access, but
-- preserve owner-scoped RLS workflows through a narrow SECURITY DEFINER predicate.
BEGIN;

CREATE OR REPLACE FUNCTION public.mnty_is_marketing_provider_profile_owner(
  p_provider_profile_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     AND EXISTS (
       SELECT 1
       FROM public.marketing_provider_profiles p
       WHERE p.id = p_provider_profile_id
         AND p.owner_user_id = auth.uid()
     );
$function$;

REVOKE ALL ON FUNCTION public.mnty_is_marketing_provider_profile_owner(uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mnty_is_marketing_provider_profile_owner(uuid)
  TO authenticated;

DROP POLICY IF EXISTS "Public can view active marketing providers"
  ON public.marketing_provider_profiles;
REVOKE SELECT ON TABLE public.marketing_provider_profiles FROM anon, authenticated;

-- digital_pages owner paths must not query the now-private base table directly.
DROP POLICY IF EXISTS "digital_pages_owner_insert" ON public.digital_pages;
CREATE POLICY "digital_pages_owner_insert"
  ON public.digital_pages FOR INSERT TO authenticated
  WITH CHECK (
    status = 'DRAFT'
    AND created_by = (SELECT auth.uid())
    AND updated_by = (SELECT auth.uid())
    AND (
      (
        business_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.user_memberships m
          WHERE m.user_id = (SELECT auth.uid())
            AND m.business_id = digital_pages.business_id
            AND m.status = 'ACTIVE'
            AND upper(COALESCE(m.role, '')) = ANY (
              ARRAY['SUPER_ADMIN','ADMIN','OWNER','MANAGER','BUSINESS_OWNER']::text[]
            )
        )
      )
      OR (
        provider_profile_id IS NOT NULL
        AND public.mnty_is_marketing_provider_profile_owner(provider_profile_id)
      )
    )
  );

DROP POLICY IF EXISTS "digital_pages_owner_select" ON public.digital_pages;
CREATE POLICY "digital_pages_owner_select"
  ON public.digital_pages FOR SELECT TO authenticated
  USING (
    (
      business_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.user_memberships m
        WHERE m.user_id = (SELECT auth.uid())
          AND m.business_id = digital_pages.business_id
          AND m.status = 'ACTIVE'
          AND upper(COALESCE(m.role, '')) = ANY (
            ARRAY['SUPER_ADMIN','ADMIN','OWNER','MANAGER','BUSINESS_OWNER']::text[]
          )
      )
    )
    OR (
      provider_profile_id IS NOT NULL
      AND public.mnty_is_marketing_provider_profile_owner(provider_profile_id)
    )
  );

DROP POLICY IF EXISTS "digital_pages_owner_update_draft" ON public.digital_pages;
CREATE POLICY "digital_pages_owner_update_draft"
  ON public.digital_pages FOR UPDATE TO authenticated
  USING (
    status <> 'PUBLISHED'
    AND (
      (
        business_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.user_memberships m
          WHERE m.user_id = (SELECT auth.uid())
            AND m.business_id = digital_pages.business_id
            AND m.status = 'ACTIVE'
            AND upper(COALESCE(m.role, '')) = ANY (
              ARRAY['SUPER_ADMIN','ADMIN','OWNER','MANAGER','BUSINESS_OWNER']::text[]
            )
        )
      )
      OR (
        provider_profile_id IS NOT NULL
        AND public.mnty_is_marketing_provider_profile_owner(provider_profile_id)
      )
    )
  )
  WITH CHECK (
    status <> 'PUBLISHED'
    AND updated_by = (SELECT auth.uid())
    AND (
      (
        business_id IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM public.user_memberships m
          WHERE m.user_id = (SELECT auth.uid())
            AND m.business_id = digital_pages.business_id
            AND m.status = 'ACTIVE'
            AND upper(COALESCE(m.role, '')) = ANY (
              ARRAY['SUPER_ADMIN','ADMIN','OWNER','MANAGER','BUSINESS_OWNER']::text[]
            )
        )
      )
      OR (
        provider_profile_id IS NOT NULL
        AND public.mnty_is_marketing_provider_profile_owner(provider_profile_id)
      )
    )
  );

DROP POLICY IF EXISTS "digital_page_sections_owner_manage" ON public.digital_page_sections;
CREATE POLICY "digital_page_sections_owner_manage"
  ON public.digital_page_sections FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.digital_pages p
      WHERE p.id = digital_page_sections.page_id
        AND (
          (
            p.business_id IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.user_memberships m
              WHERE m.user_id = auth.uid()
                AND m.business_id = p.business_id
                AND m.status = 'ACTIVE'
                AND upper(COALESCE(m.role, '')) = ANY (
                  ARRAY['SUPER_ADMIN','ADMIN','OWNER','MANAGER','BUSINESS_OWNER']::text[]
                )
            )
          )
          OR (
            p.provider_profile_id IS NOT NULL
            AND public.mnty_is_marketing_provider_profile_owner(p.provider_profile_id)
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.digital_pages p
      WHERE p.id = digital_page_sections.page_id
        AND (
          (
            p.business_id IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM public.user_memberships m
              WHERE m.user_id = auth.uid()
                AND m.business_id = p.business_id
                AND m.status = 'ACTIVE'
                AND upper(COALESCE(m.role, '')) = ANY (
                  ARRAY['SUPER_ADMIN','ADMIN','OWNER','MANAGER','BUSINESS_OWNER']::text[]
                )
            )
          )
          OR (
            p.provider_profile_id IS NOT NULL
            AND public.mnty_is_marketing_provider_profile_owner(p.provider_profile_id)
          )
        )
    )
  );

DROP POLICY IF EXISTS "Providers view assigned projects" ON public.marketing_project_participants;
CREATE POLICY "Providers view assigned projects"
  ON public.marketing_project_participants FOR SELECT TO authenticated
  USING (
    public.mnty_is_marketing_provider_profile_owner(provider_id)
  );

DROP POLICY IF EXISTS "marketing_provider_services_owner_manage" ON public.marketing_provider_services;
CREATE POLICY "marketing_provider_services_owner_manage"
  ON public.marketing_provider_services FOR ALL TO authenticated
  USING (
    COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    AND public.mnty_is_marketing_provider_profile_owner(provider_id)
  )
  WITH CHECK (
    COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    AND public.mnty_is_marketing_provider_profile_owner(provider_id)
  );

DROP POLICY IF EXISTS "Owners view their subscriptions" ON public.marketing_provider_subscriptions;
CREATE POLICY "Owners view their subscriptions"
  ON public.marketing_provider_subscriptions FOR SELECT TO authenticated
  USING (
    public.mnty_is_marketing_provider_profile_owner(provider_id)
  );

COMMIT;
