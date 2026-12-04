import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_BUSINESS_APPROVAL_REGISTRY_AUTH_HARDENING.sql", import.meta.url), "utf8");

test("business approval function pins search_path and remains SECURITY DEFINER", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION private\.review_business_approval_atomic\(/);
  assert.match(sql, /SECURITY DEFINER/);
  assert.match(sql, /SET search_path = ''/);
});

test("only tenant-wide OWNER/ADMIN or private platform registry can approve", () => {
  assert.match(sql, /membership\.business_id IS NULL/);
  assert.match(sql, /membership\.branch_id IS NULL/);
  assert.match(sql, /upper\(membership\.role::text\) IN \('OWNER', 'ADMIN'\)/);
  assert.match(sql, /FROM private\.platform_admins AS platform_admin/);
  assert.doesNotMatch(sql, /'SUPER_ADMIN'/);
});

test("approval creates owner membership and does not let any active role suppress it", () => {
  assert.match(sql, /upper\(membership\.role::text\) IN \('OWNER', 'BUSINESS_OWNER'\)/);
  assert.match(sql, /membership\.organization_id IS NOT DISTINCT FROM r\.organization_id/);
  assert.match(sql, /membership\.branch_id IS NULL/);
  assert.match(sql, /'BUSINESS_OWNER', '\{\}'::jsonb, 'ACTIVE'/);
  assert.match(sql, /r\.business_id, NULL,/);
});

test("legacy temporary owner assignments are retired on both decisions", () => {
  const matches = sql.match(/permissions ->> 'auto_assigned_default_owner' = 'true'/g) || [];
  assert.equal(matches.length, 2);
  assert.match(sql, /SET status = 'INACTIVE'/);
});

test("approval remains atomic and uses a row lock", () => {
  assert.match(sql, /FROM public\.approval_requests[\s\S]*?FOR UPDATE/);
  assert.match(sql, /status = 'PENDING'/);
  assert.match(sql, /UPDATE public\.businesses[\s\S]*?status = 'ACTIVE'/);
  assert.match(sql, /jsonb_build_object\('approval_status', 'APPROVED'\)/);
  assert.match(sql, /jsonb_build_object\('approval_status', 'REJECTED'\)/);
});

test("proposal is not an automatic migration and contains no destructive DDL", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
  assert.equal((sql.match(/ROLLBACK;/g) || []).length, 1);
  assert.ok(sql.trimEnd().endsWith("ROLLBACK;"));
  assert.doesNotMatch(sql, /COMMIT;/);
});
