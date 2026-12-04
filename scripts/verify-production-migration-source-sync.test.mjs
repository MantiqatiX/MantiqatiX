import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const booleanMigration = await readFile(new URL("../supabase/migrations/20261203195838_platform_admin_registry_boolean_guard.sql", import.meta.url), "utf8");
const helperMigration = await readFile(new URL("../supabase/migrations/20261203195847_platform_admin_helper_registry_only.sql", import.meta.url), "utf8");

test("registry boolean migration uses the exact applied Production version and pins search_path", () => {
  assert.match(booleanMigration, /CREATE OR REPLACE FUNCTION public\.mnty_is_registered_platform_admin\(\)/);
  assert.match(booleanMigration, /SECURITY DEFINER[\s\S]*?SET search_path = ''/);
  assert.match(booleanMigration, /private\.platform_admins/);
  assert.match(booleanMigration, /REVOKE ALL[\s\S]*FROM PUBLIC/);
  assert.match(booleanMigration, /REVOKE ALL[\s\S]*FROM anon/);
  assert.match(booleanMigration, /GRANT EXECUTE[\s\S]*TO authenticated/);
});

test("legacy platform-admin helper uses the applied registry helper", () => {
  // Preserve the historical SQL comment verbatim; the manifest binds the file to the ledger.
  assert.match(helperMigration, /CREATE OR REPLACE FUNCTION public\.mnty_can_platform_admin\(\)/);
  assert.match(helperMigration, /SELECT public\.mnty_is_registered_platform_admin\(\)/);
  assert.match(helperMigration, /SECURITY DEFINER[\s\S]*?SET search_path = ''/);
  assert.match(helperMigration, /REVOKE ALL[\s\S]*FROM PUBLIC/);
  assert.match(helperMigration, /REVOKE ALL[\s\S]*FROM anon/);
  assert.match(helperMigration, /GRANT EXECUTE[\s\S]*TO authenticated/);
});

test("only the exact applied version identifiers are tracked", async () => {
  await assert.rejects(
    readFile(new URL("../supabase/migrations/20261203153000_platform_admin_registry_boolean_guard.sql", import.meta.url), "utf8"),
    { code: "ENOENT" }
  );
  await assert.rejects(
    readFile(new URL("../supabase/migrations/20261203195000_platform_admin_helper_registry_only.sql", import.meta.url), "utf8"),
    { code: "ENOENT" }
  );
  assert.ok(booleanMigration.length > 0);
  assert.ok(helperMigration.length > 0);
});
