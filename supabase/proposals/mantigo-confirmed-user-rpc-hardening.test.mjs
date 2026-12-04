import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./MANTIGO_CONFIRMED_USER_RPC_HARDENING.sql", import.meta.url), "utf8");

const targets = [
  "create_mantigo_ride_backend",
  "create_mantigo_ride_backend_v2",
  "create_mantigo_bid_backend",
  "accept_mantigo_bid_backend",
  "confirm_mantigo_cash_payment_backend",
  "get_mantigo_captain_earnings_backend",
  "list_mantigo_captain_rides_backend",
  "list_mantigo_customer_rides_backend",
  "list_open_mantigo_rides_backend",
  "lock_mantigo_fare_backend",
  "match_mantigo_ride_backend",
  "mantigo_rate_ride",
  "update_mantigo_captain_presence_backend",
  "update_mantigo_trip_status_backend",
  "submit_mantigo_captain_application",
];

test("proposal defines a private, non-executable confirmed-user assertion", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION private\.mnty_assert_confirmed_user\(\)/);
  assert.match(sql, /SECURITY INVOKER[\s\S]*SET search_path = ''/);
  assert.match(sql, /auth\.uid\(\) IS NULL/);
  assert.match(sql, /auth\.jwt\(\) ->> 'is_anonymous'\) IS DISTINCT FROM 'false'/);
  assert.match(sql, /MESSAGE = 'CONFIRMED_USER_REQUIRED'/);
  assert.match(sql, /REVOKE ALL ON FUNCTION private\.mnty_assert_confirmed_user\(\) FROM authenticated/);
});

test("proposal targets the exact 15 Production user-facing MantiGO RPCs", () => {
  const targetBlock = sql.slice(sql.indexOf("v_targets text[]"), sql.indexOf("];", sql.indexOf("v_targets text[]")));
  for (const name of targets) assert.ok(targetBlock.includes("public." + name + "("), "missing target " + name);
  assert.equal((targetBlock.match(/'public\./g) || []).length, 15);
});

test("proposal verifies identity, ACL, ownership and exact PL/pgSQL SECURITY DEFINER contract before rewriting", () => {
  assert.match(sql, /p\.prosecdef/);
  assert.match(sql, /p\.prokind = 'f'/);
  assert.match(sql, /lanname = 'plpgsql'/);
  assert.match(sql, /has_function_privilege\('authenticated', v_oid, 'EXECUTE'\)/);
  assert.match(sql, /has_function_privilege\('anon', v_oid, 'EXECUTE'\)/);
  assert.match(sql, /v_owner <> v_helper_owner/);
  assert.match(sql, /v_definition NOT ILIKE '%auth\.uid\(\)%'/);
});

test("guard is injected before existing business logic without changing signatures or ACL statements", () => {
  assert.match(sql, /regexp_replace\([\s\S]*PERFORM private\.mnty_assert_confirmed_user\(\)/);
  assert.ok(sql.includes("E'^([[:blank:]]*)BEGIN[[:blank:]]*
  assert.match(sql, /EXECUTE v_updated_definition/);
  assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\./);
  assert.doesNotMatch(sql, /REVOKE ALL ON FUNCTION public\./);
  assert.match(sql, /accept_mantigo_bid_backend -> lock_mantigo_fare_backend/);
});

test("captain earnings uses the live Production ledger column names", () => {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.get_mantigo_captain_earnings_backend(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(start >= 0);
  assert.ok(body.includes("PERFORM private.mnty_assert_confirmed_user();"));
  assert.ok(body.includes("sum(l.gross_amount)"));
  assert.ok(body.includes("sum(l.commission_amount)"));
  assert.ok(body.includes("sum(l.captain_net_amount)"));
  assert.ok(!body.includes("l.amount"));
  assert.ok(!body.includes("l.captain_amount"));
});

test("proposal is rollback-scoped, review-only and non-destructive", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /BEGIN;[\s\S]*ROLLBACK;/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});
"), "inject only on the PL/pgSQL BEGIN line");
  assert.ok(sql.includes("'im'"), "match BEGIN case-insensitively across lines");
  assert.match(sql, /EXECUTE v_updated_definition/);
  assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\./);
  assert.doesNotMatch(sql, /REVOKE ALL ON FUNCTION public\./);
  assert.match(sql, /accept_mantigo_bid_backend -> lock_mantigo_fare_backend/);
});

test("captain earnings uses the live Production ledger column names", () => {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.get_mantigo_captain_earnings_backend(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(start >= 0);
  assert.ok(body.includes("PERFORM private.mnty_assert_confirmed_user();"));
  assert.ok(body.includes("sum(l.gross_amount)"));
  assert.ok(body.includes("sum(l.commission_amount)"));
  assert.ok(body.includes("sum(l.captain_net_amount)"));
  assert.ok(!body.includes("l.amount"));
  assert.ok(!body.includes("l.captain_amount"));
});

test("proposal is rollback-scoped, review-only and non-destructive", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /BEGIN;[\s\S]*ROLLBACK;/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});
