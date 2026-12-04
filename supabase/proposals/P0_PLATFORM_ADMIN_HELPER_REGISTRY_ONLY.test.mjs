import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_PLATFORM_ADMIN_HELPER_REGISTRY_ONLY.sql", import.meta.url), "utf8");

test("legacy platform admin helper delegates only to the registry helper", () => {
  const functionStart = sql.indexOf("CREATE OR REPLACE FUNCTION public.is_platform_admin()");
  const commentStart = sql.indexOf("COMMENT ON FUNCTION public.is_platform_admin()", functionStart);
  const functionDefinition = sql.slice(functionStart, commentStart);
  assert.notEqual(functionStart, -1);
  assert.match(functionDefinition, /SELECT public\.mnty_is_registered_platform_admin\(\)/);
  assert.match(functionDefinition, /SECURITY INVOKER/);
  assert.match(functionDefinition, /SET search_path = ''/);
  assert.doesNotMatch(functionDefinition, /user_memberships|SUPER_ADMIN|full_control|scope.?=.?.?PLATFORM/);
});

test("helper signature is preserved and proposal does not alter grants", () => {
  assert.match(sql, /RETURNS boolean/);
  assert.doesNotMatch(sql, /GRANT |REVOKE /);
});

test("proposal is review-only, rollback-scoped and non-destructive", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP FUNCTION|DROP TABLE|TRUNCATE|DELETE FROM/i);
  assert.equal((sql.match(/ROLLBACK;/g) || []).length, 1);
  assert.ok(sql.trimEnd().endsWith("ROLLBACK;"));
  assert.doesNotMatch(sql, /COMMIT;/);
});
