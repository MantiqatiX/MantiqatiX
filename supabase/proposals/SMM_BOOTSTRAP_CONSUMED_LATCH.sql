-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Production read-only evidence: docs/PRODUCTION_SMM_BOOTSTRAP_CASCADE_AUDIT_20261203.md
-- Do not apply until all 328 Production migration entries are reconciled,
-- generated through Supabase CLI, and tested on isolated staging.

-- The latch deliberately has no FK to auth.users or smm_admins. Deleting the
-- final Auth account must never delete or reset this permanent security state.
CREATE SCHEMA IF NOT EXISTS smm_private;
REVOKE ALL ON SCHEMA smm_private FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS smm_private.smm_admin_bootstrap_latch (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton = true),
  bootstrap_consumed boolean NOT NULL,
  consumed_at timestamptz NOT NULL,
  consume_reason text NOT NULL
);

ALTER TABLE smm_private.smm_admin_bootstrap_latch ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE smm_private.smm_admin_bootstrap_latch
  FROM PUBLIC, anon, authenticated, service_role;

-- Production currently has one SMM administrator. Refuse to initialize the
-- latch if the reviewed target no longer matches that audited state; do not
-- silently open a first-signup bootstrap in an empty registry.
DO $proposal$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.smm_admins) THEN
    RAISE EXCEPTION
      'SMM_BOOTSTRAP_LATCH_REQUIRES_EXISTING_ADMIN: reconcile the live registry and use explicit operator provisioning';
  END IF;
END;
$proposal$;

INSERT INTO smm_private.smm_admin_bootstrap_latch (
  singleton,
  bootstrap_consumed,
  consumed_at,
  consume_reason
)
VALUES (
  true,
  true,
  clock_timestamp(),
  'Initialized consumed for the existing Production SMM administrator'
)
ON CONFLICT (singleton) DO UPDATE
SET bootstrap_consumed = true,
    consumed_at = coalesce(
      smm_private.smm_admin_bootstrap_latch.consumed_at,
      EXCLUDED.consumed_at
    ),
    consume_reason = 'Permanently consumed by the reviewed Production hardening proposal';

-- Replace the existing trigger function without dropping or recreating its
-- auth.users trigger. The latch row serializes any explicitly authorized
-- bootstrap attempt and remains consumed after Auth-user deletion.
CREATE OR REPLACE FUNCTION public.smm_bootstrap_first_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_consumed boolean;
BEGIN
  SELECT latch.bootstrap_consumed
    INTO v_consumed
    FROM smm_private.smm_admin_bootstrap_latch AS latch
   WHERE latch.singleton = true
   FOR UPDATE;

  -- Missing latch is fail-closed: no signup may create an SMM administrator.
  IF NOT FOUND OR v_consumed IS DISTINCT FROM false THEN
    RETURN NEW;
  END IF;

  -- Any pre-existing administrator consumes the one-time bootstrap. This
  -- prevents a manually reset or restored latch from creating another admin.
  IF EXISTS (SELECT 1 FROM public.smm_admins) THEN
    UPDATE smm_private.smm_admin_bootstrap_latch
       SET bootstrap_consumed = true,
           consumed_at = coalesce(consumed_at, clock_timestamp()),
           consume_reason = 'Existing SMM administrator found; bootstrap consumed'
     WHERE singleton = true;
    RETURN NEW;
  END IF;

  INSERT INTO public.smm_admins (user_id)
  VALUES (NEW.id);

  UPDATE smm_private.smm_admin_bootstrap_latch
     SET bootstrap_consumed = true,
         consumed_at = clock_timestamp(),
         consume_reason = 'One-time SMM administrator bootstrap consumed'
   WHERE singleton = true;

  RETURN NEW;
END;
$function$;

-- Preserve the known Production boundary: no direct invocation by PUBLIC,
-- anon or authenticated. Do not widen service_role or client permissions.
REVOKE ALL ON FUNCTION public.smm_bootstrap_first_admin()
  FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE smm_private.smm_admin_bootstrap_latch IS
  'Permanent one-time SMM administrator bootstrap latch. Independent of Auth users and never cascades on Auth deletion.';

COMMENT ON FUNCTION public.smm_bootstrap_first_admin() IS
  'Fail-closed Auth INSERT trigger. A private singleton row serializes and consumes one-time bootstrap; deleting Auth users cannot reopen promotion.';
