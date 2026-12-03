import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL(
  "../../migrations/20261203153000_platform_admin_registry_boolean_guard.sql",
  import.meta.url,
);
const sql = await readFile(migrationUrl, "utf8");

test("registry check is a zero-argument boolean SECURITY DEFINER function", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.mnty_is_registered_platform_admin\(\)\s+RETURNS boolean/i);
  assert.match(sql, /LANGUAGE sql\s+STABLE\s+SECURITY DEFINER/i);
  assert.match(sql, /SET search_path\s*=\s*''/i);
});

test("platform-root authority comes only from the private registry and authenticated uid", () => {
  assert.match(sql, /auth\.uid\(\)\s+IS NOT NULL/i);
  assert.match(sql, /auth\.jwt\(\)\s*->>\s*'is_anonymous'/i);
  assert.match(sql, /FROM private\.platform_admins/i);
  assert.match(sql, /platform_admin\.user_id\s*=\s*auth\.uid\(\)/i);
  const functionBody = sql.split("AS $function$")[1]?.split("$function$;")[0] ?? "";
  assert.ok(functionBody.length > 0, "expected a function body");
  assert.doesNotMatch(functionBody, /mnty_can\s*\(|user_memberships|permissions/i);
});

test("function execution is not granted to PUBLIC or anon", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_is_registered_platform_admin\(\) FROM PUBLIC/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_is_registered_platform_admin\(\) FROM anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.mnty_is_registered_platform_admin\(\) TO authenticated/i);
});

test("migration documents the release dependency", () => {
  assert.match(sql, /must be applied before deploying the API candidate/i);
  assert.match(sql, /does not infer platform authority from tenant roles or permissions/i);
});
