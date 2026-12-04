-- P0 SMM first-admin bootstrap latch.
-- Review-only proposal: execute only in an isolated database, then ROLLBACK.
-- Production currently has one SMM admin. The latch is initialized CONSUMED
-- so deleting the last Auth user can never re-open first-signup promotion.

BEGIN;

CREATE TABLE IF NOT EXISTS private.smm_admin_bootstrap_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  consumed boolean NOT NULL DEFAULT true,
  consumed_at timestamptz NOT NULL DEFAULT now(),
  -- Intentionally no FK to auth.users: Auth deletion must not cascade into
  -- or otherwise reset the permanent bootstrap-consumed state.
  consumed_by uuid
);

ALTER TABLE private.smm_admin_bootstrap_state OWNER TO postgres;
ALTER TABLE private.smm_admin_bootstrap_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.smm_admin_bootstrap_state FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE private.smm_admin_bootstrap_state
  FROM PUBLIC, anon, authenticated, service_role;

-- Existing Production must start consumed. If a latch row already exists,
-- this operation can only move it toward the safe state, never reopen it.
INSERT INTO private.smm_admin_bootstrap_state (
  singleton,
  consumed,
  consumed_at,
  consumed_by
)
VALUES (true, true, now(), NULL)
ON CONFLICT (singleton) DO UPDATE
SET consumed = true,
    consumed_at = COALESCE(
      private.smm_admin_bootstrap_state.consumed_at,
      EXCLUDED.consumed_at
    );

CREATE OR REPLACE FUNCTION public.smm_bootstrap_first_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  -- A one-time compare-and-set claim. The row lock serializes concurrent
  -- Auth signups; only one INSERT can transition consumed=false to true.
  -- A missing latch row is fail-closed: no admin is created.
  UPDATE private.smm_admin_bootstrap_state
  SET consumed = true,
      consumed_at = COALESCE(consumed_at, now()),
      consumed_by = COALESCE(consumed_by, NEW.id)
  WHERE singleton = true
    AND consumed = false;

  IF FOUND THEN
    INSERT INTO public.smm_admins(user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

ALTER FUNCTION public.smm_bootstrap_first_admin() OWNER TO postgres;
REVOKE ALL ON FUNCTION public.smm_bootstrap_first_admin()
  FROM PUBLIC, anon, authenticated, service_role;

DO $verify$
DECLARE
  v_consumed boolean;
  v_function_owner text;
  v_function_security_definer boolean;
  v_function_config text[];
  v_trigger_count integer;
BEGIN
  SELECT consumed
  INTO v_consumed
  FROM private.smm_admin_bootstrap_state
  WHERE singleton = true;

  IF v_consumed IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'SMM_BOOTSTRAP_LATCH_NOT_CONSUMED';
  END IF;

  SELECT
    pg_get_userbyid(p.proowner),
    p.prosecdef,
    p.proconfig
  INTO
    v_function_owner,
    v_function_security_definer,
    v_function_config
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'smm_bootstrap_first_admin'
    AND pg_get_function_identity_arguments(p.oid) = '';

  IF v_function_owner IS DISTINCT FROM 'postgres'
     OR v_function_security_definer IS DISTINCT FROM true
     OR NOT (COALESCE(v_function_config, ARRAY[]::text[]) @> ARRAY['search_path=""'])
  THEN
    RAISE EXCEPTION 'SMM_BOOTSTRAP_FUNCTION_SECURITY_MISMATCH';
  END IF;

  IF has_function_privilege('anon', 'public.smm_bootstrap_first_admin()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.smm_bootstrap_first_admin()', 'EXECUTE')
     OR has_function_privilege('service_role', 'public.smm_bootstrap_first_admin()', 'EXECUTE')
  THEN
    RAISE EXCEPTION 'SMM_BOOTSTRAP_FUNCTION_DIRECT_EXECUTE_PRESENT';
  END IF;

  SELECT count(*)
  INTO v_trigger_count
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'auth'
    AND c.relname = 'users'
    AND t.tgname = 'trg_smm_bootstrap_admin'
    AND NOT t.tgisinternal
    AND t.tgfoid = 'public.smm_bootstrap_first_admin()'::regprocedure;

  IF v_trigger_count <> 1 THEN
    RAISE EXCEPTION 'SMM_BOOTSTRAP_TRIGGER_MISSING_OR_DUPLICATED';
  END IF;
END;
$verify$;

ROLLBACK;
