-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P0: Align business approval with tenant-level approvers and the private
-- platform-admin registry; retire temporary fixed-owner memberships.
-- Production evidence reviewed 2026-12-04:
--   * business-approval Edge Function authenticates the bearer token, then
--     calls this private SECURITY DEFINER RPC with the verified user.id.
--   * The current RPC accepts any OWNER/ADMIN/SUPER_ADMIN membership in the
--     tenant, including business-scoped memberships, and does not consult
--     private.platform_admins.
--   * The current owner trigger marked its temporary membership with
--     permissions.auto_assigned_default_owner=true.
-- This proposal retains tenant-level OWNER/ADMIN approval, uses the private
-- registry for platform-root approval, and deactivates only marked temporary
-- owner memberships on approval/rejection. It does not alter unrelated roles.
-- Reconcile migration history and test with staging identities before promotion.

BEGIN;

CREATE OR REPLACE FUNCTION private.review_business_approval_atomic(
  p_actor_user_id uuid,
  p_approval_request_id character varying,
  p_action character varying
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  r public.approval_requests%rowtype;
  v_action text := pg_catalog.upper(pg_catalog.btrim(coalesce(p_action, '')));
  v_now timestamptz := pg_catalog.now();
BEGIN
  IF p_actor_user_id IS NULL OR p_approval_request_id IS NULL THEN
    RAISE EXCEPTION 'required';
  END IF;
  IF v_action NOT IN ('APPROVE', 'REJECT') THEN
    RAISE EXCEPTION 'invalid_action';
  END IF;

  SELECT *
    INTO r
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

  -- Only tenant-wide OWNER/ADMIN memberships may approve business creation.
  -- Platform-root approval is proven only by the private registry.
  IF NOT EXISTS (
    SELECT 1
      FROM public.user_memberships AS membership
     WHERE membership.user_id = p_actor_user_id
       AND membership.tenant_id = r.tenant_id
       AND membership.status = 'ACTIVE'
       AND membership.business_id IS NULL
       AND membership.branch_id IS NULL
       AND upper(membership.role::text) IN ('OWNER', 'ADMIN')
  )
  AND NOT EXISTS (
    SELECT 1
      FROM private.platform_admins AS platform_admin
     WHERE platform_admin.user_id = p_actor_user_id
  ) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF v_action = 'APPROVE' THEN
    IF r.requested_by IS NULL THEN RAISE EXCEPTION 'requester_required'; END IF;

    IF NOT EXISTS (
      SELECT 1
        FROM public.businesses AS business
       WHERE business.id = r.business_id
         AND business.tenant_id = r.tenant_id
         AND business.organization_id IS NOT DISTINCT FROM r.organization_id
    ) THEN
      RAISE EXCEPTION 'business_not_found';
    END IF;

    -- A pre-existing non-owner membership must not suppress owner creation.
    IF NOT EXISTS (
      SELECT 1
        FROM public.user_memberships AS membership
       WHERE membership.user_id = r.requested_by
         AND membership.tenant_id = r.tenant_id
         AND membership.business_id = r.business_id
         AND membership.organization_id IS NOT DISTINCT FROM r.organization_id
         AND membership.branch_id IS NULL
         AND membership.status = 'ACTIVE'
         AND upper(membership.role::text) IN ('OWNER', 'BUSINESS_OWNER')
    ) THEN
      INSERT INTO public.user_memberships (
        id, user_id, tenant_id, organization_id, business_id, branch_id,
        role, permissions, status
      ) VALUES (
        'MEM-' || pg_catalog.gen_random_uuid()::text,
        r.requested_by, r.tenant_id, r.organization_id, r.business_id, NULL,
        'BUSINESS_OWNER', '{}'::jsonb, 'ACTIVE'
      );
    END IF;

    -- Retire only the legacy trigger's explicitly marked temporary assignment.
    UPDATE public.user_memberships
       SET status = 'INACTIVE'
     WHERE tenant_id = r.tenant_id
       AND business_id = r.business_id
       AND status = 'ACTIVE'
       AND permissions ->> 'auto_assigned_default_owner' = 'true'
       AND user_id <> r.requested_by;

    UPDATE public.businesses
       SET status = 'ACTIVE',
           settings = coalesce(settings, '{}'::jsonb) || pg_catalog.jsonb_build_object('approval_status', 'APPROVED'),
           updated_at = v_now
     WHERE id = r.business_id
       AND tenant_id = r.tenant_id;

    UPDATE public.approval_requests
       SET status = 'APPROVED',
           updated_at = v_now,
           metadata = coalesce(metadata, '{}'::jsonb) || pg_catalog.jsonb_build_object(
             'resolved_by', p_actor_user_id,
             'resolved_at', v_now,
             'decision', 'APPROVE'
           )
     WHERE id = r.id
       AND status = 'PENDING';
  ELSE
    UPDATE public.businesses
       SET status = CASE
             WHEN pg_catalog.upper(pg_catalog.coalesce(status, '')) = 'ACTIVE' THEN 'INACTIVE'
             ELSE status
           END,
           settings = coalesce(settings, '{}'::jsonb) || pg_catalog.jsonb_build_object('approval_status', 'REJECTED'),
           updated_at = v_now
     WHERE id = r.business_id
       AND tenant_id = r.tenant_id;

    UPDATE public.user_memberships
       SET status = 'INACTIVE'
     WHERE tenant_id = r.tenant_id
       AND business_id = r.business_id
       AND status = 'ACTIVE'
       AND permissions ->> 'auto_assigned_default_owner' = 'true';

    UPDATE public.approval_requests
       SET status = 'REJECTED',
           updated_at = v_now,
           metadata = coalesce(metadata, '{}'::jsonb) || pg_catalog.jsonb_build_object(
             'resolved_by', p_actor_user_id,
             'resolved_at', v_now,
             'decision', 'REJECT'
           )
     WHERE id = r.id
       AND status = 'PENDING';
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

COMMENT ON FUNCTION private.review_business_approval_atomic(uuid, character varying, character varying) IS
  'Atomic business approval. Tenant-wide OWNER/ADMIN or private platform-admin registry may approve; requesters receive BUSINESS_OWNER membership; legacy temporary owner assignments are retired.';

ROLLBACK;
