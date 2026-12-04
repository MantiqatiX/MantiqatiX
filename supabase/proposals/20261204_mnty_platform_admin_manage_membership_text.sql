-- PROPOSAL ONLY — do not apply until Production migration history is reconciled
-- and the exact target schema plus isolated positive/negative tests are reviewed.
-- Fixes the live schema/API mismatch: user_memberships.id is varchar and includes
-- legacy AUTO-BIZ-OWNER-* identifiers, while the existing admin RPC accepts uuid.

CREATE OR REPLACE FUNCTION public.mnty_platform_admin_manage_membership_text(
  p_membership_id text,
  p_action text,
  p_role text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_membership public.user_memberships%rowtype;
  v_action text := upper(trim(coalesce(p_action, '')));
  v_role text := upper(trim(coalesce(p_role, '')));
  v_old jsonb;
BEGIN
  IF v_actor IS NULL OR coalesce((auth.jwt()->>'is_anonymous')::boolean, false) THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM private.platform_admins pa WHERE pa.user_id = v_actor
  ) THEN
    RAISE EXCEPTION 'PLATFORM_ADMIN_REQUIRED';
  END IF;

  IF p_membership_id IS NULL
     OR length(trim(p_membership_id)) < 1
     OR length(trim(p_membership_id)) > 160 THEN
    RAISE EXCEPTION 'INVALID_MEMBERSHIP_ID';
  END IF;

  IF v_action NOT IN ('SUSPEND', 'RESTORE', 'CHANGE_ROLE') THEN
    RAISE EXCEPTION 'INVALID_MEMBERSHIP_ACTION';
  END IF;

  SELECT * INTO v_membership
  FROM public.user_memberships
  WHERE id = trim(p_membership_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'MEMBERSHIP_NOT_FOUND';
  END IF;

  IF upper(coalesce(v_membership.role, '')) IN ('SUPER_ADMIN', 'PLATFORM_ADMIN')
     OR EXISTS (
       SELECT 1 FROM private.platform_admins pa
       WHERE pa.user_id = v_membership.user_id
     ) THEN
    RAISE EXCEPTION 'PLATFORM_OWNER_MEMBERSHIP_PROTECTED';
  END IF;

  v_old := jsonb_build_object(
    'user_id', v_membership.user_id,
    'tenant_id', v_membership.tenant_id,
    'business_id', v_membership.business_id,
    'branch_id', v_membership.branch_id,
    'role', v_membership.role,
    'status', v_membership.status
  );

  IF v_action = 'SUSPEND' THEN
    UPDATE public.user_memberships
    SET status = 'INACTIVE'
    WHERE id = trim(p_membership_id)
    RETURNING * INTO v_membership;

  ELSIF v_action = 'RESTORE' THEN
    UPDATE public.user_memberships
    SET status = 'ACTIVE'
    WHERE id = trim(p_membership_id)
    RETURNING * INTO v_membership;

  ELSE
    IF v_role NOT IN (
      'CUSTOMER', 'BUSINESS_OWNER', 'OWNER', 'MANAGER',
      'EMPLOYEE', 'STAFF', 'SERVICE_PROVIDER'
    ) THEN
      RAISE EXCEPTION 'INVALID_MEMBERSHIP_ROLE';
    END IF;

    IF v_role <> 'CUSTOMER' AND v_membership.business_id IS NULL THEN
      RAISE EXCEPTION 'BUSINESS_SCOPE_REQUIRED_FOR_ROLE';
    END IF;

    IF v_role IN ('OWNER', 'BUSINESS_OWNER') AND v_membership.branch_id IS NOT NULL THEN
      RAISE EXCEPTION 'BUSINESS_OWNER_ROLE_REQUIRES_BUSINESS_SCOPE';
    END IF;

    IF v_membership.business_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = v_membership.business_id
        AND b.tenant_id = v_membership.tenant_id
    ) THEN
      RAISE EXCEPTION 'BUSINESS_TENANT_MISMATCH';
    END IF;

    IF v_membership.branch_id IS NOT NULL AND (
      v_membership.business_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.branches br
        WHERE br.id = v_membership.branch_id
          AND br.tenant_id = v_membership.tenant_id
          AND br.business_id = v_membership.business_id
      )
    ) THEN
      RAISE EXCEPTION 'BRANCH_BUSINESS_MISMATCH';
    END IF;

    UPDATE public.user_memberships
    SET role = v_role
    WHERE id = trim(p_membership_id)
    RETURNING * INTO v_membership;
  END IF;

  INSERT INTO public.audit_logs (
    id, tenant_id, organization_id, business_id, branch_id,
    actor_user_id, action, entity_type, entity_id,
    old_values, new_values, result
  ) VALUES (
    gen_random_uuid()::text,
    v_membership.tenant_id,
    v_membership.organization_id,
    v_membership.business_id,
    v_membership.branch_id,
    v_actor,
    CASE v_action
      WHEN 'SUSPEND' THEN 'PLATFORM_MEMBERSHIP_SUSPENDED'
      WHEN 'RESTORE' THEN 'PLATFORM_MEMBERSHIP_RESTORED'
      ELSE 'PLATFORM_MEMBERSHIP_ROLE_CHANGED'
    END,
    'user_membership',
    v_membership.id,
    v_old,
    jsonb_build_object(
      'user_id', v_membership.user_id,
      'tenant_id', v_membership.tenant_id,
      'business_id', v_membership.business_id,
      'branch_id', v_membership.branch_id,
      'role', v_membership.role,
      'status', v_membership.status
    ),
    'SUCCESS'
  );

  RETURN jsonb_build_object(
    'id', v_membership.id,
    'user_id', v_membership.user_id,
    'role', v_membership.role,
    'status', v_membership.status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.mnty_platform_admin_manage_membership_text(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mnty_platform_admin_manage_membership_text(text, text, text) TO authenticated;
