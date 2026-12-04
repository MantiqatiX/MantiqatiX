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

test("proposal defines a private confirmed-user assertion", () => {
  assert.ok(sql.includes("CREATE OR REPLACE FUNCTION private.mnty_assert_confirmed_user()"));
  assert.ok(sql.includes("SECURITY INVOKER"));
  assert.ok(sql.includes("SET search_path = ''"));
  assert.ok(sql.includes("auth.uid() IS NULL"));
  assert.ok(sql.includes("(auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'false'"));
  assert.ok(sql.includes("MESSAGE = 'CONFIRMED_USER_REQUIRED'"));
  assert.ok(sql.includes("REVOKE ALL ON FUNCTION private.mnty_assert_confirmed_user() FROM authenticated"));
});

test("proposal targets the exact 15 Production MantiGO RPCs", () => {
  const start = sql.indexOf("v_targets text[]");
  const end = sql.indexOf("];", start);
  const targetBlock = sql.slice(start, end);
  assert.ok(start >= 0 && end > start);
  for (const name of targets) assert.ok(targetBlock.includes("public." + name + "("), "missing " + name);
  assert.equal((targetBlock.match(/'public\./g) || []).length, 15);
});

test("proposal validates the exact function contract before rewriting", () => {
  for (const fragment of [
    "p.prosecdef",
    "p.prokind = 'f'",
    "lanname = 'plpgsql'",
    "has_function_privilege('authenticated', v_oid, 'EXECUTE')",
    "has_function_privilege('anon', v_oid, 'EXECUTE')",
    "v_owner <> v_helper_owner",
    "v_definition NOT ILIKE '%auth.uid()%'",
  ]) assert.ok(sql.includes(fragment), "missing precondition " + fragment);
});

test("guard injection is anchored to the PLpgSQL BEGIN line and uses a valid replacement literal", () => {
  assert.ok(sql.includes("E'^[[:blank:]]*BEGIN[[:blank:]]*$'"));
  assert.ok(sql.includes("'im'"));
  assert.ok(sql.includes("E'BEGIN\\n  PERFORM private.mnty_assert_confirmed_user();'"));
  assert.ok(!sql.includes("\\\\1BEGIN"));
  assert.ok(sql.includes("PERFORM private.mnty_assert_confirmed_user();"));
  assert.ok(sql.includes("EXECUTE v_updated_definition"));
  assert.ok(!sql.includes("GRANT EXECUTE ON FUNCTION public."));
  assert.ok(!sql.includes("REVOKE ALL ON FUNCTION public."));
});

test("captain earnings uses the live Production ledger columns", () => {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.get_mantigo_captain_earnings_backend(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(start >= 0);
  assert.ok(body.includes("PERFORM private.mnty_assert_confirmed_user();"));
  assert.ok(body.includes("SET search_path = ''"));
  assert.ok(body.includes("sum(l.gross_amount)"));
  assert.ok(body.includes("sum(l.commission_amount)"));
  assert.ok(body.includes("sum(l.captain_net_amount)"));
  assert.ok(!body.includes("l.amount"));
  assert.ok(!body.includes("l.captain_amount"));
});

test("proposal is rollback-scoped, review-only and non-destructive", () => {
  assert.ok(sql.includes("REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION"));
  assert.ok(sql.includes("BEGIN;"));
  assert.ok(sql.includes("ROLLBACK;"));
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});

test("proposal contains one complete guard block and one rollback boundary", () => {
  assert.equal((sql.match(/DO \$confirmed_user_guard\$/g) || []).length, 1);
  assert.equal((sql.match(/CREATE OR REPLACE FUNCTION public\.get_mantigo_captain_earnings_backend\(/g) || []).length, 1);
  assert.equal((sql.match(/ROLLBACK;/g) || []).length, 1);
  assert.ok(sql.trimEnd().endsWith("ROLLBACK;"));
});
"));
  assert.ok(sql.includes("'im'"));
  assert.ok(sql.includes("PERFORM private.mnty_assert_confirmed_user();"));
  assert.ok(sql.includes("EXECUTE v_updated_definition"));
  assert.ok(!sql.includes("GRANT EXECUTE ON FUNCTION public."));
  assert.ok(!sql.includes("REVOKE ALL ON FUNCTION public."));
});

test("captain earnings uses the live Production ledger columns", () => {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.get_mantigo_captain_earnings_backend(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(start >= 0);
  assert.ok(body.includes("PERFORM private.mnty_assert_confirmed_user();"));
  assert.ok(body.includes("SET search_path = ''"));
  assert.ok(body.includes("sum(l.gross_amount)"));
  assert.ok(body.includes("sum(l.commission_amount)"));
  assert.ok(body.includes("sum(l.captain_net_amount)"));
  assert.ok(!body.includes("l.amount"));
  assert.ok(!body.includes("l.captain_amount"));
});

test("proposal is rollback-scoped, review-only and non-destructive", () => {
  assert.ok(sql.includes("REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION"));
  assert.ok(sql.includes("BEGIN;"));
  assert.ok(sql.includes("ROLLBACK;"));
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});

test("proposal contains one complete guard block and one rollback boundary", () => {
  assert.equal((sql.match(/DO \$confirmed_user_guard\$/g) || []).length, 1);
  assert.equal((sql.match(/CREATE OR REPLACE FUNCTION public\.get_mantigo_captain_earnings_backend\(/g) || []).length, 1);
  assert.equal((sql.match(/ROLLBACK;/g) || []).length, 1);
  assert.ok(sql.trimEnd().endsWith("ROLLBACK;"));
});
