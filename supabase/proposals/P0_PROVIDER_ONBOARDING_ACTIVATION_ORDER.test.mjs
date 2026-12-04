import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./P0_PROVIDER_ONBOARDING_ACTIVATION_ORDER.sql", import.meta.url), "utf8");
const start = sql.indexOf("CREATE OR REPLACE FUNCTION private.review_provider_onboarding_atomic(");
const businessInsert = sql.indexOf("INSERT INTO public.businesses(", start);
const profileInsert = sql.indexOf("INSERT INTO public.marketing_provider_profiles(", businessInsert);
const ownerInsert = sql.indexOf("INSERT INTO public.user_memberships(", profileInsert);
const activate = sql.indexOf("UPDATE public.businesses", ownerInsert);
const functionEnd = sql.indexOf("$function$;", start);

test("proposal replaces the exact private RPC signature and pins SECURITY DEFINER search_path", () => {
  assert.notEqual(start, -1);
  assert.match(sql, /RETURNS jsonb[\s\S]*LANGUAGE plpgsql[\s\S]*SECURITY DEFINER[\s\S]*SET search_path = ''/);
  assert.match(sql, /WHERE platform_admin\.user_id = p_actor_user_id/);
});

test("provider business is inserted inactive before profile, owner membership and activation", () => {
  assert.ok(businessInsert > start);
  assert.ok(profileInsert > businessInsert);
  assert.ok(ownerInsert > profileInsert);
  assert.ok(activate > ownerInsert);
  assert.match(sql.slice(businessInsert, profileInsert), /'INACTIVE'/);
  assert.match(sql.slice(activate, functionEnd), /status = 'ACTIVE'/);
});

test("one canonical BUSINESS_OWNER membership carries provider capabilities", () => {
  const body = sql.slice(start, functionEnd);
  const membershipInserts = body.match(/INSERT INTO public\.user_memberships\(/g) || [];
  assert.equal(membershipInserts.length, 1);
  const ownerSection = body.slice(ownerInsert - start, activate - start);
  assert.match(ownerSection, /'BUSINESS_OWNER'/);
  assert.doesNotMatch(ownerSection, /'SERVICE_PROVIDER'/);
  for (const permission of ["service_provider", "provider", "provider_orders", "provider_profile", "provider_schedule", "provider_finance"]) {
    assert.match(ownerSection, new RegExp("'" + permission + "', true"));
  }
  assert.match(ownerSection, /'provider_profile_id', v_profile_id/);
});

test("duplicate provider detection remains compatible with legacy provider memberships", () => {
  assert.match(sql, /pg_catalog\.upper\(membership\.role\) = 'SERVICE_PROVIDER'/);
  assert.match(sql, /membership\.permissions, '\{\}'::jsonb\) @> '\{"service_provider": true\}'::jsonb/);
  assert.match(sql, /profile\.owner_user_id = membership\.user_id/);
  assert.match(sql, /provider_membership_already_exists/);
});

test("legal activation guard is preserved and not bypassed", () => {
  assert.match(sql, /legal_gate_business_activation\(\)/);
  assert.match(sql, /legal_assert_action\(\)/);
  assert.doesNotMatch(sql, /DISABLE TRIGGER|session_replication_role|SET CONSTRAINTS ALL DEFERRED/i);
});

test("decision and request states fail closed", () => {
  assert.match(sql, /p_decision IS NULL OR p_decision NOT IN/);
  assert.match(sql, /FOR UPDATE/);
  assert.match(sql, /v_req\.status <> 'PENDING'/);
  assert.match(sql, /v_ar\.status <> 'PENDING'/);
});

test("membership response remains compatible and identifies its canonical role", () => {
  assert.match(sql, /'membership_id', v_owner_membership_id/);
  assert.match(sql, /'owner_membership_id', v_owner_membership_id/);
  assert.match(sql, /'membership_role', 'BUSINESS_OWNER'/);
  assert.match(sql, /'service_provider', true/);
});

test("proposal remains review-only, rollback-scoped and contains no destructive DDL", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
  assert.equal((sql.match(/ROLLBACK;/g) || []).length, 1);
  assert.ok(sql.trimEnd().endsWith("ROLLBACK;"));
  assert.doesNotMatch(sql, /COMMIT;/);
});

test("provider review RPC is callable only by the service-role backend", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION private\.review_provider_onboarding_atomic\(uuid, uuid, text, text\)[\s\S]*FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION private\.review_provider_onboarding_atomic\(uuid, uuid, text, text\)[\s\S]*TO service_role/);
});
