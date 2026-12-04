-- Review-only proposal. Legal CMS is a platform-wide capability. Only a
-- registered platform root or a dedicated, unscoped LEGAL_ADMIN membership in
-- the MNTY-PLATFORM tenant may manage legal documents and agreements.
BEGIN;

CREATE OR REPLACE FUNCTION private.legal_is_admin(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT p_user_id IS NOT NULL
     AND (
       EXISTS (
         SELECT 1 FROM private.platform_admins pa
         WHERE pa.user_id = p_user_id
       )
       OR EXISTS (
         SELECT 1 FROM public.user_memberships m
         WHERE m.user_id = p_user_id
           AND m.tenant_id = 'MNTY-PLATFORM'
           AND COALESCE(m.status, 'ACTIVE') = 'ACTIVE'
           AND upper(m.role) = 'LEGAL_ADMIN'
           AND m.business_id IS NULL
           AND m.branch_id IS NULL
       )
     );
$function$;

CREATE OR REPLACE FUNCTION private.legal_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.legal_is_admin(auth.uid());
$function$;

CREATE OR REPLACE FUNCTION public.legal_is_admin(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT private.legal_is_admin(p_user_id);
$function$;

-- RLS policies must check the current actor, not accept an arbitrary user ID.
-- Rewrite all existing policy references to the zero-argument current-user helper.
DO $policy_hardening$
DECLARE
  r record;
  v_using text;
  v_check text;
  v_sql text;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        qual LIKE '%private.legal_is_admin(%'
        OR with_check LIKE '%private.legal_is_admin(%'
      )
  LOOP
    v_using := replace(
      r.qual,
      'private.legal_is_admin(( SELECT auth.uid() AS uid))',
      'private.legal_is_admin()'
    );
    v_check := CASE WHEN r.with_check IS NULL THEN NULL ELSE replace(
      r.with_check,
      'private.legal_is_admin(( SELECT auth.uid() AS uid))',
      'private.legal_is_admin()'
    ) END;

    IF v_using = r.qual
       AND (r.with_check IS NULL OR v_check = r.with_check) THEN
      RAISE EXCEPTION 'LEGAL_ADMIN_POLICY_REWRITE_NOT_APPLIED:%', r.policyname;
    END IF;

    v_sql := format(
      'ALTER POLICY %I ON %I.%I USING (%s)',
      r.policyname, r.schemaname, r.tablename, v_using
    );
    IF v_check IS NOT NULL THEN
      v_sql := v_sql || format(' WITH CHECK (%s)', v_check);
    END IF;
    EXECUTE v_sql;
  END LOOP;
END;
$policy_hardening$;

-- Only the zero-argument current-user helper is callable by API roles.
REVOKE ALL ON FUNCTION private.legal_is_admin(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.legal_is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.legal_is_admin() TO anon, authenticated;

-- Edge Function service role uses the user-id helper after verifying the JWT.
REVOKE ALL ON FUNCTION public.legal_is_admin(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.legal_is_admin(uuid) TO service_role;

COMMIT;
