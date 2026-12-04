import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_BUSINESS_OWNER_ASSIGNMENT_HARDENING.sql", import.meta.url), "utf8");

test("replacement trigger pins an empty search_path and remains SECURITY DEFINER", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.assign_default_owner_to_unowned_business\(\)/);
  assert.match(sql, /SECURITY DEFINER/);
  assert.match(sql, /SET search_path = ''/);
});

test("pending business registrations are not assigned a temporary fixed owner", () => {
  assert.match(sql, /upper\(coalesce\(NEW\.status, ''\)\) <> 'ACTIVE'/);
  assert.match(sql, /NEW\.settings ->> 'approval_status'/);
  assert.match(sql, /IN \('PENDING', 'REJECTED'\)/);
  assert.match(sql, /BUSINESS_APPROVAL_STATUS_NOT_FINAL/);
  assert.doesNotMatch(sql, /FROM auth\.users/i);
  assert.doesNotMatch(sql, /@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
});

test("provider onboarding derives ownership from its provider profile", () => {
  assert.match(sql, /public\.marketing_provider_profiles AS profile/);
  assert.match(sql, /profile\.business_id = NEW\.id/);
  assert.match(sql, /profile\.owner_user_id IS NOT NULL/);
  assert.match(sql, /v_owner_id/);
  assert.match(sql, /'BUSINESS_OWNER'/);
});

test("active business without explicit or provider owner fails closed", () => {
  assert.match(sql, /BUSINESS_OWNER_MEMBERSHIP_REQUIRED/);
  assert.match(sql, /public\.user_memberships/);
  assert.match(sql, /membership\.status = 'ACTIVE'/);
});

test("deferred trigger validates both insert and activation updates", () => {
  assert.match(sql, /CREATE CONSTRAINT TRIGGER trg_assign_default_owner_to_unowned_business/);
  assert.match(sql, /AFTER INSERT OR UPDATE ON public\.businesses/);
  assert.match(sql, /DEFERRABLE INITIALLY DEFERRED/);
  assert.match(sql, /BUSINESS_OWNER_GUARD_TRIGGER_CONTRACT_MISMATCH/);
});

test("proposal is rollback-scoped and does not mutate existing memberships", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /before promoting this SQL/);
  assert.match(sql, /INSERT INTO public\.user_memberships/);
  assert.doesNotMatch(sql, /UPDATE public\.user_memberships|DELETE FROM public\.user_memberships/i);
  assert.equal((sql.match(/ROLLBACK;/g) || []).length, 1);
  assert.ok(sql.trimEnd().endsWith("ROLLBACK;"));
  assert.doesNotMatch(sql, /COMMIT;/);
});
