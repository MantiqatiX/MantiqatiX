-- Review-only proposal: prevent every authenticated user from reading all
-- matrimony profile fields (including guardian/direct contact and sensitive
-- personal attributes). Public discovery must use a separately reviewed,
-- sanitized server projection; it must never read this base table directly.
--
-- Apply only after confirming all profile-management flows and staging role tests.
BEGIN;

DROP POLICY IF EXISTS "matrimony_profiles_select" ON public.matrimony_profiles;
CREATE POLICY "matrimony_profiles_select_owner_or_platform_root"
  ON public.matrimony_profiles
  FOR SELECT
  TO authenticated
  USING (
    owner_user_id = (SELECT auth.uid())
    OR public.mnty_can_platform_admin()
  );

-- Existing policies used is_platform_admin(), which treats any tenant ADMIN or
-- SUPER_ADMIN membership as platform-wide authority. Keep owner management,
-- but require the private registered platform-admin helper for global access.
DROP POLICY IF EXISTS "matrimony_profiles_update" ON public.matrimony_profiles;
CREATE POLICY "matrimony_profiles_update_owner_or_platform_root"
  ON public.matrimony_profiles
  FOR UPDATE
  TO authenticated
  USING (
    owner_user_id = (SELECT auth.uid())
    OR public.mnty_can_platform_admin()
  )
  WITH CHECK (
    owner_user_id = (SELECT auth.uid())
    OR public.mnty_can_platform_admin()
  );

DROP POLICY IF EXISTS "matrimony_profiles_delete" ON public.matrimony_profiles;
CREATE POLICY "matrimony_profiles_delete_owner_or_platform_root"
  ON public.matrimony_profiles
  FOR DELETE
  TO authenticated
  USING (
    owner_user_id = (SELECT auth.uid())
    OR public.mnty_can_platform_admin()
  );

COMMIT;
