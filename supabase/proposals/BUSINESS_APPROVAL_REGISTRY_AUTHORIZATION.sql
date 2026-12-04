-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Replaces the live service-role-only business approval RPC.
-- The Edge Function verifies the caller JWT with auth.getUser() and passes the
-- verified actor UUID. This database RPC independently resolves platform-root
-- authority from private.platform_admins; tenant membership labels are not root
-- authority. Only service_role can execute this function.

CREATE OR REPLACE FUNCTION private.review_business_approval_atomic(
  p_actor_user_id uuid,
  p_approval_request_id character varying,
  p_action character varying
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  r public.approval_requests%ROWTYPE;
  v_action text := upper(trim(p_action));
  v_now timestamptz := pg_catalog.now();
  v_is_registered_platform_admin boolean := false;
BEGIN
  IF p_actor_user_id IS NULL OR p_approval_request_id IS NULL THEN
    RAISE EXCEPTION 'required';
  END IF;
  IF v_action NOT IN ('APPROVE', 'REJECT') THEN
    RAISE EXCEPTION 'invalid_action';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM private.platform_admins pa
    WHERE pa.user_id = p_actor_user_id
  ) INTO v_is_registered_platform_admin;

  SELECT * INTO r
  FROM public.approval_requests
  WHERE id = p_approval_request_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'approval_not_found'; END IF;
  IF upper(r.status) <> 'PENDING' THEN RAISE EXCEPTION 'approval_already_resolved'; END IF;
  IF upper(r.entity_type) <> 'BUSINESS'
     OR upper(r.request_type) <> 'CREATE'
     OR r.business_id IS NULL THEN
    RAISE EXCEPTION 'unsupported_approval';
  END IF;

  IF NOT v_is_registered_platform_admin AND NOT EXISTS (
    SELECT 1
    FROM public.user_memberships m
    WHERE m.user_id = p_actor_user_id
      AND m.tenant_id = r.tenant_id
      AND m.status = 'ACTIVE'
      AND upper(m.role) IN ('OWNER', 'ADMIN')
      AND m.business_id IS NULL
      AND m.branch_id IS NULL
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF v_action = 'APPROVE' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = r.business_id AND b.tenant_id = r.tenant_id
    ) THEN
      RAISE EXCEPTION 'business_not_found';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.user_memberships m
      WHERE m.user_id = r.requested_by
        AND m.tenant_id = r.tenant_id
        AND m.business_id = r.business_id
        AND m.status = 'ACTIVE'
        AND upper(m.role) IN ('BUSINESS_OWNER', 'OWNER')
    ) THEN
      INSERT INTO public.user_memberships(
        id, user_id, tenant_id, organization_id, business_id,
        branch_id, role, permissions, status
      ) VALUES (
        'MEM-' || pg_catalog.gen_random_uuid()::text,
        r.requested_by, r.tenant_id, r.organization_id, r.business_id,
        r.branch_id, 'BUSINESS_OWNER', '{}'::jsonb, 'ACTIVE'
      );
    END IF;

    UPDATE public.businesses
    SET status = 'ACTIVE', updated_at = v_now
    WHERE id = r.business_id AND tenant_id = r.tenant_id;

    UPDATE public.approval_requests
    SET status = 'APPROVED',
        updated_at = v_now,
        metadata = coalesce(metadata, '{}'::jsonb) || pg_catalog.jsonb_build_object(
          'resolved_by', p_actor_user_id,
          'resolved_at', v_now,
          'decision', 'APPROVE'
        )
    WHERE id = r.id AND status = 'PENDING';
  ELSE
    UPDATE public.approval_requests
    SET status = 'REJECTED',
        updated_at = v_now,
        metadata = coalesce(metadata, '{}'::jsonb) || pg_catalog.jsonb_build_object(
          'resolved_by', p_actor_user_id,
          'resolved_at', v_now,
          'decision', 'REJECT'
        )
    WHERE id = r.id AND status = 'PENDING';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'success', true,
    'approvalRequestId', r.id,
    'status', CASE WHEN v_action = 'APPROVE' THEN 'APPROVED' ELSE 'REJECTED' END,
    'businessId', r.business_id,
    'activated', v_action = 'APPROVE'
  );
END;
$function$;

REVOKE ALL ON FUNCTION private.review_business_approval_atomic(uuid, character varying, character varying) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.review_business_approval_atomic(uuid, character varying, character varying) FROM anon;
REVOKE ALL ON FUNCTION private.review_business_approval_atomic(uuid, character varying, character varying) FROM authenticated;
GRANT EXECUTE ON FUNCTION private.review_business_approval_atomic(uuid, character varying, character varying) TO service_role;
