import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_PLATFORM_ADMIN_HELPER_REGISTRY_ONLY.sql", import.meta.url), "utf8");

test("legacy platform admin helper delegates only to the registry helper", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.is_platform_admin\(\)/);
  assert.match(sql, /SELECT public\.mnty_is_registered_platform_admin\(\)/);
  assert.match(sql, /SECURITY INVOKER/);
  assert.match(sql, /SET search_path = ''/);
  const executableSql = sql.replace(/^\\s*--.*$/gm, "");\n  assert.doesNotMatch(executableSql, /user_memberships|SUPER_ADMIN|full_control|scope.?=.?.?PLATFORM/);
});

test("helper signature is preserved and proposal does not alter grants", () => {
  assert.match(sql, /RETURNS boolean/);
  assert.doesNotMatch(sql, /GRANT |REVOKE /);
});

test("proposal is review-only and non-destructive", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP FUNCTION|DROP TABLE|TRUNCATE|DELETE FROM/i);
});
