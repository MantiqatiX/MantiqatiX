-- Review-only proposal. Do not apply until registration/approval flows are
-- validated against a non-production database and migration history is reconciled.
--
-- The deferred trigger currently attaches a single hard-coded catalog-owner
-- account to every inserted business that lacks an owner membership. The live
-- business-register Edge Function intentionally creates PENDING businesses
-- before approval; the atomic approval function later creates the requester's
-- BUSINESS_OWNER membership. The trigger therefore creates an additional,
-- unrelated ACTIVE owner before approval and leaves it in place afterward.
--
-- Retire only the trigger and its trigger function. Do not rewrite existing
-- memberships here; existing auto-assigned records require per-business owner
-- verification and a separately approved data repair.
BEGIN;

DROP TRIGGER IF EXISTS trg_assign_default_owner_to_unowned_business
  ON public.businesses;

DROP FUNCTION IF EXISTS public.assign_default_owner_to_unowned_business();

COMMIT;
