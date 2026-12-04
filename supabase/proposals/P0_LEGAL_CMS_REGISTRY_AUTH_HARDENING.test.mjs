import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_LEGAL_CMS_REGISTRY_AUTH_HARDENING.sql", import.meta.url), "utf8");

test("legal authorization helper uses a pinned empty search_path", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION private\.legal_is_admin\(\)/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION private\.legal_is_admin\(p_user_id uuid/);
  assert.match(sql, /SECURITY DEFINER/);
  assert.match(sql, /SET search_path = ''/);
});

test("legal admin is private-registry or platform-scoped LEGAL_ADMIN only", () => {
  assert.equal((sql.match(/FROM private\.platform_admins AS platform_admin/g) || []).length, 2);
  assert.equal((sql.match(/membership\.tenant_id = 'MNTY-PLATFORM'/g) || []).length, 2);
  assert.match(sql, /membership\.tenant_id = 'MNTY-PLATFORM'/);
  assert.match(sql, /membership\.business_id IS NULL/);
  assert.match(sql, /membership\.branch_id IS NULL/);
  assert.match(sql, /upper\(membership\.role::text\) = 'LEGAL_ADMIN'/);
  assert.doesNotMatch(sql, /'SUPER_ADMIN'|'ADMIN'/);
});

test("proposal is review-only and non-destructive", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM|DROP FUNCTION/i);
});
