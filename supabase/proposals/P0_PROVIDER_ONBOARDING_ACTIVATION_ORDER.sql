-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Generated from the active Production function and activation trigger definitions.
-- Fixes the observed ordering conflict: legal_gate_business_activation() is a BEFORE
-- INSERT/UPDATE trigger and requires an owner membership before ACTIVE status.
-- Never bypass the legal gate; create the business inactive, attach owner/profile,
-- then activate it so legal_assert_action() still runs in the same transaction.

CREATE OR REPLACE FUNCTION private.review_provider_onboarding_atomic(
  p_actor_user_id uuid,
  p_onboarding_request_id uuid,
  p_decision text,
  p_rejection_reason text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_req public.provider_onboarding_requests%rowtype;
  v_ar public.account_registration_requests%rowtype;
  v_business_id uuid;
  v_profile_id uuid;
  v_owner_membership_id varchar;
  v_code varchar;
  v_slug varchar;
BEGIN
  IF p_actor_user_id IS NULL OR p_onboarding_request_id IS NULL THEN
    RAISE EXCEPTION 'required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM private.platform_admins AS platform_admin
    WHERE platform_admin.user_id = p_actor_user_id
  ) THEN
    RAISE EXCEPTION 'platform_admin_required';
  END IF;

  IF p_decision IS NULL OR p_decision NOT IN ('APPROVED', 'REJECTED') THEN
    RAISE EXCEPTION 'invalid_decision';
  END IF;

  SELECT * INTO v_req
  FROM public.provider_onboarding_requests
  WHERE id = p_onboarding_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'onboarding_not_found';
  END IF;

  IF v_req.status <> 'PENDING' THEN
    RAISE EXCEPTION 'onboarding_not_pending';
  END IF;

  SELECT * INTO v_ar
  FROM public.account_registration_requests
  WHERE id = v_req.registration_request_id
  FOR UPDATE;

  IF NOT FOUND OR v_ar.status <> 'PENDING' THEN
    RAISE EXCEPTION 'registration_not_pending';
  END IF;

  IF p_decision = 'REJECTED' THEN
    UPDATE public.provider_onboarding_requests
    SET status = 'REJECTED',
        reviewed_by = p_actor_user_id,
        reviewed_at = pg_catalog.now(),
        rejection_reason = NULLIF(pg_catalog.btrim(COALESCE(p_rejection_reason, '')), ''),
        updated_at = pg_catalog.now()
    WHERE id = v_req.id;

    UPDATE public.account_registration_requests
    SET status = 'REJECTED',
        reviewed_by = p_actor_user_id,
        reviewed_at = pg_catalog.now(),
        updated_at = pg_catalog.now()
    WHERE id = v_req.registration_request_id;

    RETURN pg_catalog.jsonb_build_object(
      'status', 'REJECTED',
      'onboarding_request_id', v_req.id
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.user_memberships AS membership
    LEFT JOIN public.marketing_provider_profiles AS profile
      ON profile.business_id = membership.business_id
     AND profile.owner_user_id = membership.user_id
    WHERE membership.user_id = v_req.user_id
      AND membership.tenant_id = v_req.tenant_id
      AND membership.status = 'ACTIVE'
      AND (
        pg_catalog.upper(membership.role) = 'SERVICE_PROVIDER'
        OR (
          pg_catalog.upper(membership.role) IN ('BUSINESS_OWNER', 'OWNER')
          AND COALESCE(membership.permissions, '{}'::jsonb) @> '{"service_provider": true}'::jsonb
          AND profile.id IS NOT NULL
        )
      )
  ) THEN
    RAISE EXCEPTION 'provider_membership_already_exists';
  END IF;

  v_business_id := pg_catalog.gen_random_uuid();
  v_code := 'BIZ-' || pg_catalog.upper(pg_catalog.replace(pg_catalog.substr(v_business_id::text, 1, 8), '-', ''));
  v_slug := pg_catalog.lower(pg_catalog.regexp_replace(pg_catalog.btrim(v_req.business_name), '[^a-zA-Z0-9]+', '-', 'g'));

  IF v_slug = '' THEN
    v_slug := 'business-' || pg_catalog.substr(v_business_id::text, 1, 8);
  END IF;

  v_slug := pg_catalog.left(v_slug, 90) || '-' || pg_catalog.substr(v_business_id::text, 1, 8);

  -- The legal activation trigger is BEFORE INSERT/UPDATE. Insert inactive first.
  INSERT INTO public.businesses(
    id, tenant_id, organization_id, name, code, status, settings
  )
  VALUES (
    v_business_id,
    v_req.tenant_id,
    v_req.organization_id,
    v_req.business_name,
    v_code,
    'INACTIVE',
    pg_catalog.jsonb_build_object(
      'source', 'provider_onboarding',
      'onboarding_request_id', v_req.id
    )
  );

  v_profile_id := pg_catalog.gen_random_uuid();

  INSERT INTO public.marketing_provider_profiles(
    id, provider_kind, business_id, owner_user_id, name_ar, name_en, slug, description,
    specialties, service_areas, portfolio, status, is_verified, is_featured,
    ranking_weight, settings, profile_image_path
  )
  VALUES (
    v_profile_id,
    v_req.provider_kind,
    v_business_id,
    v_req.user_id,
    v_req.business_name,
    v_req.name_en,
    v_slug,
    v_req.description,
    v_req.specialties,
    v_req.service_areas,
    v_req.portfolio,
    'ACTIVE',
    true,
    false,
    0,
    pg_catalog.jsonb_build_object(
      'source', 'provider_onboarding',
      'onboarding_request_id', v_req.id
    ),
    v_req.profile_image_path
  );

  -- Create one canonical BUSINESS_OWNER membership before activation. The Demo schema
  -- enforces one membership per user/business/branch, so provider capabilities are
  -- represented by explicit permission keys rather than a duplicate SERVICE_PROVIDER row.
  -- The deferred trigger sees this membership and preserves it.
  v_owner_membership_id := pg_catalog.gen_random_uuid()::text;

  INSERT INTO public.user_memberships(
    id, user_id, tenant_id, organization_id, business_id, role, permissions, status
  )
  VALUES (
    v_owner_membership_id,
    v_req.user_id,
    v_req.tenant_id,
    v_req.organization_id,
    v_business_id,
    'BUSINESS_OWNER',
    pg_catalog.jsonb_build_object(
      'owner', true,
      'catalog', true,
      'catalog_write', true,
      'content_manage', true,
      'profile_manage', true,
      'catalog_read_only', false,
      'owner_linked_by_admin', true,
      'provider_onboarding_owner', true,
      'service_provider', true,
      'provider', true,
      'provider_orders', true,
      'provider_profile', true,
      'provider_schedule', true,
      'provider_finance', true,
      'provider_profile_id', v_profile_id
    ),
    'ACTIVE'
  );

  -- This UPDATE invokes legal_gate_business_activation() only after the owner membership
  -- exists. legal_assert_action() remains authoritative; missing required consent aborts
  -- the entire transaction and rolls back the business, profile and memberships.
  UPDATE public.businesses
  SET status = 'ACTIVE',
      updated_at = pg_catalog.now()
  WHERE id = v_business_id
    AND tenant_id = v_req.tenant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'provider_business_activation_failed';
  END IF;

  UPDATE public.provider_onboarding_requests
  SET status = 'APPROVED',
      reviewed_by = p_actor_user_id,
      reviewed_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  WHERE id = v_req.id;

  UPDATE public.account_registration_requests
  SET status = 'APPROVED',
      reviewed_by = p_actor_user_id,
      reviewed_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  WHERE id = v_req.registration_request_id;

  INSERT INTO public.audit_logs(
    id, tenant_id, organization_id, actor_user_id, action, entity_type, entity_id,
    old_values, new_values, result
  )
  VALUES (
    pg_catalog.gen_random_uuid()::text,
    v_req.tenant_id,
    v_req.organization_id,
    p_actor_user_id,
    'PROVIDER_ONBOARDING_APPROVED',
    'provider_onboarding_request',
    v_req.id::text,
    pg_catalog.jsonb_build_object('status', 'PENDING'),
    pg_catalog.jsonb_build_object(
      'status', 'APPROVED',
      'business_id', v_business_id,
      'provider_profile_id', v_profile_id,
      'owner_membership_id', v_owner_membership_id,
      'membership_id', v_owner_membership_id,
      'membership_role', 'BUSINESS_OWNER',
      'service_provider', true
    ),
    'SUCCESS'
  );

  RETURN pg_catalog.jsonb_build_object(
    'status', 'APPROVED',
    'onboarding_request_id', v_req.id,
    'business_id', v_business_id,
    'provider_profile_id', v_profile_id,
    'owner_membership_id', v_owner_membership_id,
    'membership_id', v_owner_membership_id,
    'membership_role', 'BUSINESS_OWNER',
    'service_provider', true
  );
END;
$function$;

COMMENT ON FUNCTION private.review_provider_onboarding_atomic(uuid, uuid, text, text)
IS 'Approves provider onboarding atomically. Creates the business inactive, creates owner and provider memberships, then activates through the legal gate.';

-- The private schema grants USAGE to authenticated in Production. Revoke the
-- default PUBLIC function execution and permit only the service-role Edge
-- Function path; never trust a browser-supplied p_actor_user_id.
REVOKE ALL ON FUNCTION private.review_provider_onboarding_atomic(uuid, uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.review_provider_onboarding_atomic(uuid, uuid, text, text)
  TO service_role;

ROLLBACK;
