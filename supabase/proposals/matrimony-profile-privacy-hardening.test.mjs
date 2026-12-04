import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./MATRIMONY_PROFILE_PRIVACY_HARDENING.sql", import.meta.url), "utf8");

assert.match(sql, /CREATE OR REPLACE FUNCTION public\.mnty_is_matrimony_request_party\(p_request_id uuid\)/);
assert.match(sql, /CREATE OR REPLACE FUNCTION public\.mnty_can_unlock_matrimony_request\(p_request_id uuid\)/);
for (const name of ["mnty_is_matrimony_request_party", "mnty_can_unlock_matrimony_request"]) {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public." + name + "(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(body.includes("(auth.jwt() ->> 'is_anonymous') IS NOT DISTINCT FROM 'false'"), name + " must reject anonymous Auth sessions");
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
for (const table of ["matrimony_profiles", "matrimony_requests", "matrimony_contact_unlocks"]) {
  for (const policy of ["authenticated_sessions_only", "non_anonymous_authenticated_guard", "mnt_non_anonymous_boundary"]) {
    assert.ok(sql.includes('DROP POLICY IF EXISTS "' + policy + '" ON public.' + table), "blanket policy remains: " + table + "/" + policy);
  }
}
assert.doesNotMatch(sql, /COALESCE\(\(auth\.jwt\(\) ->> 'is_anonymous'\)::boolean, false\) = false/);
assert.equal((sql.match(/CREATE POLICY "matrimony_confirmed_auth_only"/g) || []).length, 3);
assert.equal((sql.match(/IS NOT DISTINCT FROM 'false'/g) || []).length, 8);
for (const table of ["matrimony_profiles", "matrimony_requests", "matrimony_contact_unlocks"]) {
  assert.ok(sql.includes("ON public." + table + " AS RESTRICTIVE FOR ALL TO authenticated"), "missing fail-closed restrictive gate for " + table);
}

assert.match(sql, /BEGIN;[\s\S]*COMMIT;/);

console.log("MATRIMONY_PROFILE_PRIVACY_HARDENING=PASS");
