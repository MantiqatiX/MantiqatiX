-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- P0: Remove the fixed-account fallback from the deferred business-owner trigger.
-- Production evidence reviewed 2026-12-04:
--   * trg_assign_default_owner_to_unowned_business is an active, deferred
--     AFTER INSERT trigger on public.businesses.
--   * The current SECURITY DEFINER trigger function looks up one fixed auth.users
--     email and inserts a BUSINESS_OWNER membership for that account.
--   * business-register creates an INACTIVE/PENDING business without a membership;
--     private.review_business_approval_atomic creates the requesting user's
--     BUSINESS_OWNER membership when approval is granted.
--   * private.review_provider_onboarding_atomic creates an ACTIVE business,
--     a marketing_provider_profiles row with owner_user_id, and a
--     SERVICE_PROVIDER membership in the same transaction.
-- This replacement preserves pending-registration behavior and derives provider
-- ownership from the provider profile. Any other ACTIVE business inserted
-- without an owner membership or provider owner now fails closed instead of
-- silently assigning ownership to a fixed account.
-- Reconcile migration history and test both registration flows on staging
-- before promoting this SQL to supabase/migrations or applying it to Production.

BEGIN;

CREATE OR REPLACE FUNCTION public.assign_default_owner_to_unowned_business()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_owner_id uuid;
BEGIN
  -- If the creation transaction already linked an active business owner,
  -- preserve that explicit ownership.
  IF EXISTS (
    SELECT 1
      FROM public.user_memberships AS membership
     WHERE membership.business_id = NEW.id
       AND membership.tenant_id = NEW.tenant_id
       AND upper(membership.role::text) IN ('BUSINESS_OWNER', 'OWNER')
       AND membership.status = 'ACTIVE'
  ) THEN
    RETURN NEW;
  END IF;

  -- Business registration remains inactive until an approval transaction
  -- creates the requester's owner membership. Do not assign a temporary
  -- platform account as the business owner.
  IF upper(coalesce(NEW.status, '')) <> 'ACTIVE' THEN
    RETURN NEW;
  END IF;

  IF upper(coalesce(NEW.settings ->> 'approval_status', '')) IN ('PENDING', 'REJECTED') THEN
    RAISE EXCEPTION 'BUSINESS_APPROVAL_STATUS_NOT_FINAL';
  END IF;

  -- Provider onboarding creates the provider profile and its owner_user_id
  -- in the same transaction as the business. The deferred trigger sees it.
  SELECT profile.owner_user_id
    INTO v_owner_id
    FROM public.marketing_provider_profiles AS profile
   WHERE profile.business_id = NEW.id
     AND profile.owner_user_id IS NOT NULL
   LIMIT 1;

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'BUSINESS_OWNER_MEMBERSHIP_REQUIRED';
  END IF;

  INSERT INTO public.user_memberships (
    id,
    user_id,
    tenant_id,
    organization_id,
    business_id,
    role,
    permissions,
    status
  )
  VALUES (
    'AUTO-BIZ-OWNER-' || pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', ''),
    v_owner_id,
    NEW.tenant_id,
    NEW.organization_id,
    NEW.id,
    'BUSINESS_OWNER',
    pg_catalog.jsonb_build_object(
      'owner', true,
      'catalog', true,
      'catalog_write', true,
      'content_manage', true,
      'profile_manage', true,
      'catalog_read_only', false,
      'owner_linked_by_admin', true,
      'auto_assigned_provider_owner', true
    ),
    'ACTIVE'
  );

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.assign_default_owner_to_unowned_business() IS
  'Deferred business ownership guard. Preserves explicit owner membership, skips inactive pending registrations, derives provider owner from marketing_provider_profiles.owner_user_id, and fails closed for active businesses without an owner. No fixed account identity is embedded.';

-- The live trigger was AFTER INSERT only. Include UPDATE so a PENDING
-- business cannot later become ACTIVE without satisfying the same invariant.
DROP TRIGGER IF EXISTS trg_assign_default_owner_to_unowned_business
  ON public.businesses;

CREATE CONSTRAINT TRIGGER trg_assign_default_owner_to_unowned_business
AFTER INSERT OR UPDATE ON public.businesses
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION public.assign_default_owner_to_unowned_business();

DO $verify$
DECLARE
  v_definition text;
  v_deferrable boolean;
  v_initially_deferred boolean;
BEGIN
  SELECT pg_get_triggerdef(t.oid), t.tgdeferrable, t.tginitdeferred
    INTO v_definition, v_deferrable, v_initially_deferred
    FROM pg_trigger AS t
    JOIN pg_class AS c ON c.oid = t.tgrelid
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public'
     AND c.relname = 'businesses'
     AND t.tgname = 'trg_assign_default_owner_to_unowned_business'
     AND NOT t.tgisinternal;

  IF v_definition IS NULL
     OR v_definition NOT ILIKE '%AFTER INSERT OR UPDATE%'
     OR v_deferrable IS DISTINCT FROM true
     OR v_initially_deferred IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'BUSINESS_OWNER_GUARD_TRIGGER_CONTRACT_MISMATCH';
  END IF;
END;
$verify$;

ROLLBACK;
