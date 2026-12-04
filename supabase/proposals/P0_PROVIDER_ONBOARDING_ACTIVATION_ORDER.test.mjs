import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./P0_PROVIDER_ONBOARDING_ACTIVATION_ORDER.sql", import.meta.url), "utf8");
const functionStart = sql.indexOf("CREATE OR REPLACE FUNCTION private.review_provider_onboarding_atomic(");
const insertBusiness = sql.indexOf("INSERT INTO public.businesses(", functionStart);
const insertProfile = sql.indexOf("INSERT INTO public.marketing_provider_profiles(", insertBusiness);
const insertOwner = sql.indexOf("INSERT INTO public.user_memberships(", insertProfile);
const activateBusiness = sql.indexOf("UPDATE public.businesses", insertOwner);
const legalGateNote = sql.indexOf("legal_gate_business_activation()", activateBusiness);

test("proposal replaces the exact private RPC signature and pins SECURITY DEFINER search_path", () => {
  assert.notEqual(functionStart, -1);
  assert.match(sql, /RETURNS jsonb[\s\S]*LANGUAGE plpgsql[\s\S]*SECURITY DEFINER[\s\S]*SET search_path = ''/);
  assert.match(sql, /WHERE platform_admin\.user_id = p_actor_user_id/);
});

test("provider business is inserted inactive before profile and memberships", () => {
  assert.ok(insertBusiness > functionStart);
  assert.ok(insertProfile > insertBusiness);
  assert.match(sql.slice(insertBusiness, insertProfile), /'INACTIVE'/);
  assert.ok(insertOwner > insertProfile);
});

test("BUSINESS_OWNER and SERVICE_PROVIDER memberships exist before activation", () => {
  assert.ok(insertOwner > insertProfile);
  assert.ok(activateBusiness > insertOwner);
  assert.match(sql.slice(insertOwner, activateBusiness), /'BUSINESS_OWNER'/);
  assert.match(sql.slice(insertOwner, activateBusiness), /'SERVICE_PROVIDER'/);
  assert.match(sql.slice(activateBusiness, legalGateNote + 100), /status = 'ACTIVE'/);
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
  assert.match(sql, /provider_membership_already_exists/);
});

test("owner membership is bound to the verified onboarding request user", () => {
  assert.match(sql, /v_req\.user_id/);
  assert.match(sql, /'BUSINESS_OWNER'/);
  assert.match(sql, /'provider_onboarding_owner', true/);
});

test("service-provider membership and existing response fields are preserved", () => {
  assert.match(sql, /'SERVICE_PROVIDER'/);
  assert.match(sql, /'membership_id', v_membership_id/);
  assert.match(sql, /'owner_membership_id', v_owner_membership_id/);
});

test("proposal remains review-only and contains no destructive DDL", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});
