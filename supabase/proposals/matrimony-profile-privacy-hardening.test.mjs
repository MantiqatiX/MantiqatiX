import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./MATRIMONY_PROFILE_PRIVACY_HARDENING.sql", import.meta.url), "utf8");

assert.match(sql, /CREATE OR REPLACE FUNCTION public\.mnty_is_matrimony_request_party\(p_request_id uuid\)/);
assert.match(sql, /CREATE OR REPLACE FUNCTION public\.mnty_can_unlock_matrimony_request\(p_request_id uuid\)/);
for (const name of ["mnty_is_matrimony_request_party", "mnty_can_unlock_matrimony_request"]) {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public." + name + "(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(body.includes("(auth.jwt() ->> 'is_anonymous') IS NOT DISTINCT FROM 'false'"), name + " must require explicit confirmed Auth");
  assert.doesNotMatch(body, /COALESCE\s*\(/i, name + " must reject missing claims");
}

assert.match(sql, /SECURITY DEFINER[\s\S]*SET search_path = ''/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_is_matrimony_request_party\(uuid\) FROM PUBLIC, anon/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.mnty_is_matrimony_request_party\(uuid\) TO authenticated/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_can_unlock_matrimony_request\(uuid\) FROM PUBLIC, anon/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.mnty_can_unlock_matrimony_request\(uuid\) TO authenticated/);

assert.match(sql, /DROP POLICY IF EXISTS "matrimony_profiles_select"/);
assert.match(sql, /CREATE POLICY "matrimony_profiles_select_owner_or_platform_root"/);
assert.match(sql, /owner_user_id = \(SELECT auth\.uid\(\)\)/);
assert.match(sql, /public\.mnty_can_platform_admin\(\)/);
assert.match(sql, /DROP POLICY IF EXISTS "matrimony_profiles_update"/);
assert.match(sql, /CREATE POLICY "matrimony_profiles_update_owner_or_platform_root"/);
assert.match(sql, /DROP POLICY IF EXISTS "matrimony_profiles_delete"/);
assert.match(sql, /CREATE POLICY "matrimony_profiles_delete_owner_or_platform_root"/);

assert.match(sql, /DROP POLICY IF EXISTS "matrimony_requests_select"/);
assert.match(sql, /CREATE POLICY "matrimony_requests_select_parties_or_platform_root"/);
assert.match(sql, /DROP POLICY IF EXISTS "matrimony_requests_update"/);
assert.match(sql, /CREATE POLICY "matrimony_requests_update_parties_or_platform_root"/);
assert.match(sql, /public\.mnty_is_matrimony_request_party\(id\)/);

assert.match(sql, /DROP POLICY IF EXISTS "matrimony_unlocks_select"/);
assert.match(sql, /CREATE POLICY "matrimony_unlocks_select_parties_or_platform_root"/);
assert.match(sql, /DROP POLICY IF EXISTS "matrimony_unlocks_insert"/);
assert.match(sql, /CREATE POLICY "matrimony_unlocks_insert_mutually_accepted_parties"/);
assert.match(sql, /r\.status = 'ACCEPTED_MUTUAL'/);

assert.doesNotMatch(sql, /is_platform_admin\(\)/);
assert.match(sql, /BEGIN;[\s\S]*COMMIT;/);

console.log("MATRIMONY_PROFILE_PRIVACY_HARDENING=PASS");

const protectedTables = ["matrimony_profiles", "matrimony_requests", "matrimony_contact_unlocks"];
for (const table of protectedTables) assert.ok(sql.includes("'" + table + "'"), "missing strict policy target " + table);
for (const oldPolicy of ["authenticated_sessions_only", "mnt_non_anonymous_boundary", "non_anonymous_authenticated_guard"]) {
  assert.ok(sql.includes("'" + oldPolicy + "'"), "missing legacy policy cleanup " + oldPolicy);
}
assert.match(sql, /EXECUTE format\('DROP POLICY IF EXISTS %I ON public\.%I'/);
assert.match(sql, /CREATE POLICY matrimony_confirmed_auth_only ON public\.%I AS RESTRICTIVE FOR ALL TO authenticated/);
assert.match(sql, /IS NOT DISTINCT FROM %L/);
assert.doesNotMatch(sql, /COALESCE\s*\(\s*\(auth\.jwt\(\) ->> 'is_anonymous'/i);
