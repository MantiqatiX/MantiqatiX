-- REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION.
-- Read-only Production audit 2026-12-04 found user-facing MantiGO SECURITY DEFINER
-- RPCs that bind p_user_id to auth.uid() but do not require an explicit confirmed
-- Supabase Auth identity. Anonymous Auth users also receive auth.uid().
--
-- This proposal adds one private assertion and injects it at the start of the
-- existing function bodies obtained from pg_get_functiondef(). It preserves
-- signatures, transaction logic, owners and ACLs. It is deliberately dynamic
-- so it must be reviewed against the exact Production function signatures and
-- run only on a Production-equivalent isolated staging clone.
--
-- Do not apply until the 328-row Production migration history is reconciled,
-- staging role tests pass, and the exact rewritten definitions are read back.

BEGIN;

CREATE OR REPLACE FUNCTION private.mnty_assert_confirmed_user()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR (auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'false' THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'CONFIRMED_USER_REQUIRED';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION private.mnty_assert_confirmed_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.mnty_assert_confirmed_user() FROM anon;
REVOKE ALL ON FUNCTION private.mnty_assert_confirmed_user() FROM authenticated;

DO $confirmed_user_guard$
DECLARE
  v_signature text;
  v_oid regprocedure;
  v_definition text;
  v_updated_definition text;
  v_owner oid;
  v_helper_owner oid;
  v_targets text[] := ARRAY[
    'public.create_mantigo_ride_backend(uuid,text,text,text,text,text,text,numeric,text)',
    'public.create_mantigo_ride_backend_v2(uuid,text,text,text,text,text,text,numeric,text,text,double precision,double precision,double precision,double precision)',
    'public.create_mantigo_bid_backend(uuid,text,text,text,numeric,text,text,text,numeric,integer,text)',
    'public.accept_mantigo_bid_backend(uuid,text,text)',
    'public.confirm_mantigo_cash_payment_backend(uuid,text)',
    'public.get_mantigo_captain_earnings_backend(uuid)',
    'public.list_mantigo_captain_rides_backend(uuid)',
    'public.list_mantigo_customer_rides_backend(uuid,text)',
    'public.list_open_mantigo_rides_backend(uuid)',
    'public.lock_mantigo_fare_backend(uuid,text)',
    'public.match_mantigo_ride_backend(uuid,text,integer)',
    'public.mantigo_rate_ride(text,integer,text)',
    'public.update_mantigo_captain_presence_backend(uuid,text,double precision,double precision)',
    'public.update_mantigo_trip_status_backend(uuid,text,text,text)',
    'public.submit_mantigo_captain_application(uuid,text,text,text,jsonb)'
  ];
BEGIN
  SELECT proowner INTO v_helper_owner
  FROM pg_proc
  WHERE oid = 'private.mnty_assert_confirmed_user()'::regprocedure;

  FOREACH v_signature IN ARRAY v_targets LOOP
    v_oid := to_regprocedure(v_signature);
    IF v_oid IS NULL THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_TARGET_MISSING: %', v_signature;
    END IF;

    SELECT pg_get_functiondef(p.oid), p.proowner
      INTO v_definition, v_owner
    FROM pg_proc p
    WHERE p.oid = v_oid::oid
      AND p.prosecdef
      AND p.prokind = 'f'
      AND p.prolang = (SELECT oid FROM pg_language WHERE lanname = 'plpgsql');

    IF v_definition IS NULL THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_TARGET_NOT_PLPGSQL_SECURITY_DEFINER: %', v_signature;
    END IF;

    IF NOT has_function_privilege('authenticated', v_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_TARGET_AUTH_ACL_CHANGED: %', v_signature;
    END IF;

    IF has_function_privilege('anon', v_oid, 'EXECUTE') THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_TARGET_ANON_ACL_UNEXPECTED: %', v_signature;
    END IF;

    IF v_owner <> v_helper_owner THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_OWNER_MISMATCH: %', v_signature;
    END IF;

    IF v_definition ILIKE '%is_anonymous%' THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_GUARD_ALREADY_PRESENT_REVIEW_REQUIRED: %', v_signature;
    END IF;

    IF v_definition NOT ILIKE '%auth.uid()%' THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_TARGET_NOT_ACTOR_BOUND: %', v_signature;
    END IF;

    v_updated_definition := regexp_replace(
      v_definition,
      E'^([[:blank:]]*)BEGIN[[:blank:]]*$',
      E'\\1BEGIN\n  PERFORM private.mnty_assert_confirmed_user();',
      1,
      'im'
    );

    IF v_updated_definition = v_definition
       OR v_updated_definition NOT ILIKE '%PERFORM private.mnty_assert_confirmed_user();%' THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_INJECTION_FAILED: %', v_signature;
    END IF;

    EXECUTE v_updated_definition;
  END LOOP;
END;
$confirmed_user_guard$;

-- Production read-back correction: the live ledger has gross_amount and
-- captain_net_amount, not the legacy amount/captain_amount names used by this RPC.
-- Keep this explicit definition in the proposal so the confirmed-user guard and
-- current ledger contract are repaired together.
CREATE OR REPLACE FUNCTION public.get_mantigo_captain_earnings_backend(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_auth uuid := auth.uid();
  v_total bigint;
  v_completed bigint;
  v_cancelled bigint;
  v_failed bigint;
  v_gross numeric := 0;
  v_commission numeric := 0;
  v_net numeric := 0;
  v_settled numeric := 0;
  v_unsettled numeric := 0;
  v_paid bigint := 0;
BEGIN
  PERFORM private.mnty_assert_confirmed_user();

  IF v_auth IS NULL OR v_auth <> p_user_id THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mantigo_captain_profiles
    WHERE captain_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'CAPTAIN_PROFILE_REQUIRED';
  END IF;

  SELECT count(*) INTO v_total
  FROM public.mantigo_rides r
  WHERE EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_completed
  FROM public.mantigo_rides r
  WHERE r.status = 'COMPLETED' AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_cancelled
  FROM public.mantigo_rides r
  WHERE r.status = 'CANCELLED' AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_failed
  FROM public.mantigo_rides r
  WHERE r.status IN ('FAILED', 'SHOW_NO') AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT
    coalesce(sum(l.gross_amount), 0),
    coalesce(sum(l.commission_amount), 0),
    coalesce(sum(l.captain_net_amount), 0),
    coalesce(sum(CASE WHEN l.settlement_status = 'SETTLED' THEN l.captain_net_amount ELSE 0 END), 0),
    coalesce(sum(CASE WHEN l.settlement_status IS DISTINCT FROM 'SETTLED' THEN l.captain_net_amount ELSE 0 END), 0),
    count(*) FILTER (WHERE l.payment_status IN ('PAID', 'CASH_CONFIRMED'))
  INTO v_gross, v_commission, v_net, v_settled, v_unsettled, v_paid
  FROM public.mantigo_financial_ledger l
  WHERE l.captain_id = p_user_id;

  RETURN jsonb_build_object(
    'rides_total', v_total,
    'completed', v_completed,
    'cancelled', v_cancelled,
    'failed', v_failed,
    'gross', v_gross,
    'commission', v_commission,
    'net', v_net,
    'settled', v_settled,
    'unsettled', v_unsettled,
    'paid_rides', v_paid
  );
END;
$function$;

-- Required read-back before staging acceptance:
-- * all 15 function bodies call private.mnty_assert_confirmed_user() first;
-- * function signatures, owner, SECURITY DEFINER, search_path and ACLs are unchanged;
-- * authenticated confirmed users retain current behavior;
-- * anonymous JWT with is_anonymous=true and missing claim fail with 42501;
-- * user-id mismatch, captain/customer ownership, payment and state-machine checks
--   remain unchanged;
-- * nested calls (notably accept_mantigo_bid_backend -> lock_mantigo_fare_backend)
--   remain atomic and pass the same caller JWT context.

ROLLBACK;
,
      E'\\1BEGIN\n  PERFORM private.mnty_assert_confirmed_user();',
      1,
      'im'
    );

    IF v_updated_definition = v_definition
       OR v_updated_definition NOT ILIKE '%PERFORM private.mnty_assert_confirmed_user();%' THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_INJECTION_FAILED: %', v_signature;
    END IF;

    EXECUTE v_updated_definition;
  END LOOP;
END;
$confirmed_user_guard$;

-- Production read-back correction: the live ledger has gross_amount and
-- captain_net_amount, not the legacy amount/captain_amount names used by this RPC.
-- Keep this explicit definition in the proposal so the confirmed-user guard and
-- current ledger contract are repaired together.
CREATE OR REPLACE FUNCTION public.get_mantigo_captain_earnings_backend(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_auth uuid := auth.uid();
  v_total bigint;
  v_completed bigint;
  v_cancelled bigint;
  v_failed bigint;
  v_gross numeric := 0;
  v_commission numeric := 0;
  v_net numeric := 0;
  v_settled numeric := 0;
  v_unsettled numeric := 0;
  v_paid bigint := 0;
BEGIN
  PERFORM private.mnty_assert_confirmed_user();

  IF v_auth IS NULL OR v_auth <> p_user_id THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mantigo_captain_profiles
    WHERE captain_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'CAPTAIN_PROFILE_REQUIRED';
  END IF;

  SELECT count(*) INTO v_total
  FROM public.mantigo_rides r
  WHERE EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_completed
  FROM public.mantigo_rides r
  WHERE r.status = 'COMPLETED' AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_cancelled
  FROM public.mantigo_rides r
  WHERE r.status = 'CANCELLED' AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_failed
  FROM public.mantigo_rides r
  WHERE r.status IN ('FAILED', 'SHOW_NO') AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT
    coalesce(sum(l.gross_amount), 0),
    coalesce(sum(l.commission_amount), 0),
    coalesce(sum(l.captain_net_amount), 0),
    coalesce(sum(CASE WHEN l.settlement_status = 'SETTLED' THEN l.captain_net_amount ELSE 0 END), 0),
    coalesce(sum(CASE WHEN l.settlement_status IS DISTINCT FROM 'SETTLED' THEN l.captain_net_amount ELSE 0 END), 0),
    count(*) FILTER (WHERE l.payment_status IN ('PAID', 'CASH_CONFIRMED'))
  INTO v_gross, v_commission, v_net, v_settled, v_unsettled, v_paid
  FROM public.mantigo_financial_ledger l
  WHERE l.captain_id = p_user_id;

  RETURN jsonb_build_object(
    'rides_total', v_total,
    'completed', v_completed,
    'cancelled', v_cancelled,
    'failed', v_failed,
    'gross', v_gross,
    'commission', v_commission,
    'net', v_net,
    'settled', v_settled,
    'unsettled', v_unsettled,
    'paid_rides', v_paid
  );
END;
$function$;

-- Required read-back before staging acceptance:
-- * all 15 function bodies call private.mnty_assert_confirmed_user() first;
-- * function signatures, owner, SECURITY DEFINER, search_path and ACLs are unchanged;
-- * authenticated confirmed users retain current behavior;
-- * anonymous JWT with is_anonymous=true and missing claim fail with 42501;
-- * user-id mismatch, captain/customer ownership, payment and state-machine checks
--   remain unchanged;
-- * nested calls (notably accept_mantigo_bid_backend -> lock_mantigo_fare_backend)
--   remain atomic and pass the same caller JWT context.

ROLLBACK;
,
      E'\\1BEGIN\n  PERFORM private.mnty_assert_confirmed_user();',
      1,
      'im'
    );

    IF v_updated_definition = v_definition
       OR v_updated_definition NOT ILIKE '%PERFORM private.mnty_assert_confirmed_user();%' THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_INJECTION_FAILED: %', v_signature;
    END IF;

    EXECUTE v_updated_definition;
  END LOOP;
END;
$confirmed_user_guard$;

-- Production read-back correction: the live ledger has gross_amount and
-- captain_net_amount, not the legacy amount/captain_amount names used by this RPC.
-- Keep this explicit definition in the proposal so the confirmed-user guard and
-- current ledger contract are repaired together.
CREATE OR REPLACE FUNCTION public.get_mantigo_captain_earnings_backend(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_auth uuid := auth.uid();
  v_total bigint;
  v_completed bigint;
  v_cancelled bigint;
  v_failed bigint;
  v_gross numeric := 0;
  v_commission numeric := 0;
  v_net numeric := 0;
  v_settled numeric := 0;
  v_unsettled numeric := 0;
  v_paid bigint := 0;
BEGIN
  PERFORM private.mnty_assert_confirmed_user();

  IF v_auth IS NULL OR v_auth <> p_user_id THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mantigo_captain_profiles
    WHERE captain_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'CAPTAIN_PROFILE_REQUIRED';
  END IF;

  SELECT count(*) INTO v_total
  FROM public.mantigo_rides r
  WHERE EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_completed
  FROM public.mantigo_rides r
  WHERE r.status = 'COMPLETED' AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_cancelled
  FROM public.mantigo_rides r
  WHERE r.status = 'CANCELLED' AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_failed
  FROM public.mantigo_rides r
  WHERE r.status IN ('FAILED', 'SHOW_NO') AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT
    coalesce(sum(l.gross_amount), 0),
    coalesce(sum(l.commission_amount), 0),
    coalesce(sum(l.captain_net_amount), 0),
    coalesce(sum(CASE WHEN l.settlement_status = 'SETTLED' THEN l.captain_net_amount ELSE 0 END), 0),
    coalesce(sum(CASE WHEN l.settlement_status IS DISTINCT FROM 'SETTLED' THEN l.captain_net_amount ELSE 0 END), 0),
    count(*) FILTER (WHERE l.payment_status IN ('PAID', 'CASH_CONFIRMED'))
  INTO v_gross, v_commission, v_net, v_settled, v_unsettled, v_paid
  FROM public.mantigo_financial_ledger l
  WHERE l.captain_id = p_user_id;

  RETURN jsonb_build_object(
    'rides_total', v_total,
    'completed', v_completed,
    'cancelled', v_cancelled,
    'failed', v_failed,
    'gross', v_gross,
    'commission', v_commission,
    'net', v_net,
    'settled', v_settled,
    'unsettled', v_unsettled,
    'paid_rides', v_paid
  );
END;
$function$;

-- Required read-back before staging acceptance:
-- * all 15 function bodies call private.mnty_assert_confirmed_user() first;
-- * function signatures, owner, SECURITY DEFINER, search_path and ACLs are unchanged;
-- * authenticated confirmed users retain current behavior;
-- * anonymous JWT with is_anonymous=true and missing claim fail with 42501;
-- * user-id mismatch, captain/customer ownership, payment and state-machine checks
--   remain unchanged;
-- * nested calls (notably accept_mantigo_bid_backend -> lock_mantigo_fare_backend)
--   remain atomic and pass the same caller JWT context.

ROLLBACK;
,
      E'\\1BEGIN\n  PERFORM private.mnty_assert_confirmed_user();',
      1,
      'im'
    );

    IF v_updated_definition = v_definition
       OR v_updated_definition NOT ILIKE '%PERFORM private.mnty_assert_confirmed_user();%' THEN
      RAISE EXCEPTION 'MANTIGO_CONFIRMED_USER_INJECTION_FAILED: %', v_signature;
    END IF;

    EXECUTE v_updated_definition;
  END LOOP;
END;
$confirmed_user_guard$;

-- Production read-back correction: the live ledger has gross_amount and
-- captain_net_amount, not the legacy amount/captain_amount names used by this RPC.
-- Keep this explicit definition in the proposal so the confirmed-user guard and
-- current ledger contract are repaired together.
CREATE OR REPLACE FUNCTION public.get_mantigo_captain_earnings_backend(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_auth uuid := auth.uid();
  v_total bigint;
  v_completed bigint;
  v_cancelled bigint;
  v_failed bigint;
  v_gross numeric := 0;
  v_commission numeric := 0;
  v_net numeric := 0;
  v_settled numeric := 0;
  v_unsettled numeric := 0;
  v_paid bigint := 0;
BEGIN
  PERFORM private.mnty_assert_confirmed_user();

  IF v_auth IS NULL OR v_auth <> p_user_id THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.mantigo_captain_profiles
    WHERE captain_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'CAPTAIN_PROFILE_REQUIRED';
  END IF;

  SELECT count(*) INTO v_total
  FROM public.mantigo_rides r
  WHERE EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_completed
  FROM public.mantigo_rides r
  WHERE r.status = 'COMPLETED' AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_cancelled
  FROM public.mantigo_rides r
  WHERE r.status = 'CANCELLED' AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT count(*) INTO v_failed
  FROM public.mantigo_rides r
  WHERE r.status IN ('FAILED', 'SHOW_NO') AND EXISTS (
    SELECT 1 FROM public.mantigo_bids b
    WHERE b.ride_id = r.id AND b.captain_id = p_user_id AND b.status = 'ACCEPTED'
  );

  SELECT
    coalesce(sum(l.gross_amount), 0),
    coalesce(sum(l.commission_amount), 0),
    coalesce(sum(l.captain_net_amount), 0),
    coalesce(sum(CASE WHEN l.settlement_status = 'SETTLED' THEN l.captain_net_amount ELSE 0 END), 0),
    coalesce(sum(CASE WHEN l.settlement_status IS DISTINCT FROM 'SETTLED' THEN l.captain_net_amount ELSE 0 END), 0),
    count(*) FILTER (WHERE l.payment_status IN ('PAID', 'CASH_CONFIRMED'))
  INTO v_gross, v_commission, v_net, v_settled, v_unsettled, v_paid
  FROM public.mantigo_financial_ledger l
  WHERE l.captain_id = p_user_id;

  RETURN jsonb_build_object(
    'rides_total', v_total,
    'completed', v_completed,
    'cancelled', v_cancelled,
    'failed', v_failed,
    'gross', v_gross,
    'commission', v_commission,
    'net', v_net,
    'settled', v_settled,
    'unsettled', v_unsettled,
    'paid_rides', v_paid
  );
END;
$function$;

-- Required read-back before staging acceptance:
-- * all 15 function bodies call private.mnty_assert_confirmed_user() first;
-- * function signatures, owner, SECURITY DEFINER, search_path and ACLs are unchanged;
-- * authenticated confirmed users retain current behavior;
-- * anonymous JWT with is_anonymous=true and missing claim fail with 42501;
-- * user-id mismatch, captain/customer ownership, payment and state-machine checks
--   remain unchanged;
-- * nested calls (notably accept_mantigo_bid_backend -> lock_mantigo_fare_backend)
--   remain atomic and pass the same caller JWT context.

ROLLBACK;
