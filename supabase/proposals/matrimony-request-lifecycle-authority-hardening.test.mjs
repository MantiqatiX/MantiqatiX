import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";

const sql = (await readFile(new URL("./MATRIMONY_REQUEST_LIFECYCLE_AUTHORITY_HARDENING.sql", import.meta.url), "utf8")).toLowerCase();

const functions = [
  "matrimony_discover_profiles_backend",
  "matrimony_create_request_backend",
  "matrimony_respond_request_backend",
  "matrimony_unlock_contact_backend",
  "matrimony_get_unlocked_contact_backend",
];

for (const name of functions) {
  const start = sql.indexOf("create or replace function public." + name + "(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(start >= 0, "missing " + name);
  assert.ok(body.includes("auth.uid() is null"), name + " must bind an authenticated actor");
  assert.ok(body.includes("(auth.jwt() ->> 'is_anonymous') is distinct from 'false'"), name + " must reject anonymous Auth sessions");
  assert.ok(body.includes("security definer"), name + " must retain security definer");
  assert.ok(body.includes("search_path = ''"), name + " must pin an empty search_path");
}

test("only an explicit confirmed-user JWT claim passes the lifecycle guard", () => {
  const rejected = (claim) => claim !== "false";
  assert.equal(rejected("false"), false);
  assert.equal(rejected("true"), true);
  assert.equal(rejected(null), true);
  assert.ok(sql.includes("(auth.jwt() ->> 'is_anonymous') is distinct from 'false'"));
  assert.doesNotMatch(sql, /coalesce\(\(auth\.jwt\(\) ->> 'is_anonymous'\)::boolean, false\) = false/);
});

test("public discovery excludes all direct contact fields", () => {
  const start = sql.indexOf("create or replace function public.matrimony_discover_profiles_backend(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(body.includes("p.is_verified is true"));
  assert.ok(body.includes("p.owner_user_id <> auth.uid()"));
  assert.ok(!body.includes("direct_contact_phone"));
  assert.ok(!body.includes("wali_contact_phone"));
  assert.ok(!body.includes("wali_contact_name"));
  assert.ok(body.includes("greatest(1,least(coalesce(p_limit,50),50))"));
});

test("request acceptance is controlled by the target profile owner", () => {
  const start = sql.indexOf("create or replace function public.matrimony_respond_request_backend(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(body.includes("v_target_owner is distinct from auth.uid()"));
  assert.ok(body.includes("v_request.status is distinct from 'pending'"));
  assert.ok(body.includes("accepted_mutual"));
  assert.ok(body.includes("rejected"));
});

test("contact unlock is party-only, mutual, verified, and idempotent", () => {
  const start = sql.indexOf("create or replace function public.matrimony_unlock_contact_backend(");
  const end = sql.indexOf("$function$;", start);
  const body = sql.slice(start, end);
  assert.ok(body.includes("v_request.status is distinct from 'accepted_mutual'"));
  assert.ok(body.includes("auth.uid() is distinct from v_request.from_user_id"));
  assert.ok(body.includes("auth.uid() is distinct from v_target_owner"));
  assert.ok(body.includes("if found then"));
  assert.ok(body.includes("insert into public.matrimony_contact_unlocks"));
});

test("direct request/unlock DML is revoked and only RPC execution is granted", () => {
  assert.ok(sql.includes("revoke insert,update,delete on public.matrimony_requests from public,anon,authenticated"));
  assert.ok(sql.includes("revoke insert,update,delete on public.matrimony_contact_unlocks from public,anon,authenticated"));
  for (const name of ["matrimony_create_request_backend","matrimony_respond_request_backend","matrimony_unlock_contact_backend","matrimony_get_unlocked_contact_backend"]) {
    assert.ok(sql.includes("grant execute on function public." + name), "missing grant for " + name);
  }
});

test("profile verification cannot be self-asserted through direct table writes", () => {
  assert.ok(sql.includes("private.guard_matrimony_profile_verification()"));
  assert.ok(sql.includes("matrimony_verification_server_only"));
  assert.ok(sql.includes("before insert or update on public.matrimony_profiles"));
});

test("proposal has duplicate preflights and unique request/unlock constraints", () => {
  assert.ok(sql.includes("matrimony_active_request_duplicates_require_reconciliation"));
  assert.ok(sql.includes("matrimony_duplicate_contact_unlocks_require_reconciliation"));
  assert.ok(sql.includes("matrimony_contact_unlocks_request_id_key"));
  assert.ok(sql.includes("matrimony_requests_active_pair_unique"));
});

test("proposal does not contain destructive data cleanup", () => {
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});

test("proposal applies atomically", () => {
  assert.ok(sql.trimStart().startsWith("begin;"));
  assert.ok(sql.trimEnd().endsWith("commit;"));
});
