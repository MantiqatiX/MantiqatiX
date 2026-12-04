-- Review-only proposal: protect matrimonial profiles, requests and contact unlocks.
-- No public directory is exposed from these base tables. Any public discovery
-- must use a separately reviewed, sanitized server projection.
--
-- Apply only after migration-history reconciliation, call-site mapping,
-- staging role tests, and product-flow regression tests.

-- Narrow SECURITY DEFINER predicates let RLS verify request-party ownership
-- without requiring the caller to SELECT another user's private profile row.
BEGIN;

-- Existing restrictive policies treated a missing is_anonymous claim as a
-- confirmed session. Replace all historical variants with one explicit-false
-- boundary. A missing, null, or true claim must fail closed.
DO $policy_cleanup$
DECLARE
  v_table text;
  v_policy text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['matrimony_profiles','matrimony_requests','matrimony_contact_unlocks']
  LOOP
    FOREACH v_policy IN ARRAY ARRAY[
      'authenticated_sessions_only',
      'mnt_non_anonymous_boundary',
      'non_anonymous_authenticated_guard',
      'matrimony_confirmed_auth_only'
    ]
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', v_policy, v_table);
    END LOOP;
    EXECUTE format(
      'CREATE POLICY matrimony_confirmed_auth_only ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((auth.jwt() ->> %L) IS NOT DISTINCT FROM %L) WITH CHECK ((auth.jwt() ->> %L) IS NOT DISTINCT FROM %L)',
      v_table, 'is_anonymous', 'false', 'is_anonymous', 'false'
    );
  END LOOP;
END;
$policy_cleanup$;


CREATE OR REPLACE FUNCTION public.mnty_is_matrimony_request_party(p_request_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND (auth.jwt() ->> 'is_anonymous') IS NOT DISTINCT FROM 'false'
     AND EXISTS (
       SELECT 1
       FROM public.matrimony_requests r
       JOIN public.matrimony_profiles p ON p.id = r.to_profile_id
       WHERE r.id = p_request_id
         AND (r.from_user_id = (SELECT auth.uid()) OR p.owner_user_id = (SELECT auth.uid()))
     );
$function$;
REVOKE ALL ON FUNCTION public.mnty_is_matrimony_request_party(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mnty_is_matrimony_request_party(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.mnty_can_unlock_matrimony_request(p_request_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT auth.uid() IS NOT NULL
     AND (auth.jwt() ->> 'is_anonymous') IS NOT DISTINCT FROM 'false'
     AND EXISTS (
       SELECT 1
       FROM public.matrimony_requests r
       JOIN public.matrimony_profiles p ON p.id = r.to_profile_id
       WHERE r.id = p_request_id
         AND r.status = 'ACCEPTED_MUTUAL'
         AND (r.from_user_id = (SELECT auth.uid()) OR p.owner_user_id = (SELECT auth.uid()))
     );
$function$;
REVOKE ALL ON FUNCTION public.mnty_can_unlock_matrimony_request(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mnty_can_unlock_matrimony_request(uuid) TO authenticated;

-- Base profile fields include direct and guardian contact information.
DROP POLICY IF EXISTS "matrimony_profiles_select" ON public.matrimony_profiles;
CREATE POLICY "matrimony_profiles_select_owner_or_platform_root"
  ON public.matrimony_profiles FOR SELECT TO authenticated
  USING (owner_user_id = (SELECT auth.uid()) OR public.mnty_can_platform_admin());

DROP POLICY IF EXISTS "matrimony_profiles_update" ON public.matrimony_profiles;
CREATE POLICY "matrimony_profiles_update_owner_or_platform_root"
  ON public.matrimony_profiles FOR UPDATE TO authenticated
  USING (owner_user_id = (SELECT auth.uid()) OR public.mnty_can_platform_admin())
  WITH CHECK (owner_user_id = (SELECT auth.uid()) OR public.mnty_can_platform_admin());

DROP POLICY IF EXISTS "matrimony_profiles_delete" ON public.matrimony_profiles;
CREATE POLICY "matrimony_profiles_delete_owner_or_platform_root"
  ON public.matrimony_profiles FOR DELETE TO authenticated
  USING (owner_user_id = (SELECT auth.uid()) OR public.mnty_can_platform_admin());

-- Replace tenant-role-based global administrator bypasses on request records.
DROP POLICY IF EXISTS "matrimony_requests_select" ON public.matrimony_requests;
CREATE POLICY "matrimony_requests_select_parties_or_platform_root"
  ON public.matrimony_requests FOR SELECT TO authenticated
  USING (
    public.mnty_is_matrimony_request_party(id)
    OR public.mnty_can_platform_admin()
  );

DROP POLICY IF EXISTS "matrimony_requests_update" ON public.matrimony_requests;
CREATE POLICY "matrimony_requests_update_parties_or_platform_root"
  ON public.matrimony_requests FOR UPDATE TO authenticated
  USING (
    public.mnty_is_matrimony_request_party(id)
    OR public.mnty_can_platform_admin()
  )
  WITH CHECK (
    public.mnty_is_matrimony_request_party(id)
    OR public.mnty_can_platform_admin()
  );

-- Contact-unlock rows are visible only to the two request parties or registered
-- platform root; a new unlock requires mutual acceptance.
DROP POLICY IF EXISTS "matrimony_unlocks_select" ON public.matrimony_contact_unlocks;
CREATE POLICY "matrimony_unlocks_select_parties_or_platform_root"
  ON public.matrimony_contact_unlocks FOR SELECT TO authenticated
  USING (
    public.mnty_is_matrimony_request_party(request_id)
    OR public.mnty_can_platform_admin()
  );

DROP POLICY IF EXISTS "matrimony_unlocks_insert" ON public.matrimony_contact_unlocks;
CREATE POLICY "matrimony_unlocks_insert_mutually_accepted_parties"
  ON public.matrimony_contact_unlocks FOR INSERT TO authenticated
  WITH CHECK (public.mnty_can_unlock_matrimony_request(request_id));

COMMIT;
