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
  assert.match(sql, /= 'PENDING'/);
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

test("proposal is not an automatic migration and contains no destructive DDL", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /before promoting this SQL/);
  assert.doesNotMatch(sql, /DROP TRIGGER|DROP TABLE|TRUNCATE|DELETE FROM/i);
});
