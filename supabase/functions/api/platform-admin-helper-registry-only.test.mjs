import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migrationUrl = new URL(
  "../../migrations/20261203195847_platform_admin_helper_registry_only.sql",
  import.meta.url,
);
const sql = await readFile(migrationUrl, "utf8");

test("legacy platform-admin helper delegates only to registry authorization", () => {
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.mnty_can_platform_admin\(\)\s+RETURNS boolean/i);
  assert.match(sql, /LANGUAGE sql\s+STABLE\s+SECURITY DEFINER/i);
  assert.match(sql, /SET search_path\s*=\s*''/i);
  const body = sql.split("AS $function$")[1]?.split("$function$;")[0] ?? "";
  assert.match(body, /SELECT public\.mnty_is_registered_platform_admin\(\)/i);
  assert.doesNotMatch(body, /mnty_can\s*\(|user_memberships|permissions|\b(?:OWNER|ADMIN|SUPER_ADMIN)\b/i);
});

test("legacy helper is not executable by PUBLIC or anon", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_can_platform_admin\(\) FROM PUBLIC/i);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_can_platform_admin\(\) FROM anon/i);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.mnty_can_platform_admin\(\) TO authenticated/i);
});

test("migration records the registry-only compatibility contract", () => {
  assert.match(sql, /tenant OWNER, ADMIN, SUPER_ADMIN labels and permission JSON never grant global authority/i);
});
