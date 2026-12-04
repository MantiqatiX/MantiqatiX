import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P0_SMM_ADMIN_BOOTSTRAP_LATCH.sql", import.meta.url), "utf8");

assert.match(sql, /CREATE TABLE IF NOT EXISTS private\.smm_admin_bootstrap_state/);
assert.match(sql, /consumed boolean NOT NULL DEFAULT true/);
assert.match(sql, /consumed_by uuid/);
assert.doesNotMatch(sql, /consumed_by uuid REFERENCES auth\.users/i);
assert.match(sql, /ALTER TABLE private\.smm_admin_bootstrap_state ENABLE ROW LEVEL SECURITY/);
assert.match(sql, /ALTER TABLE private\.smm_admin_bootstrap_state FORCE ROW LEVEL SECURITY/);
assert.match(sql, /REVOKE ALL ON TABLE private\.smm_admin_bootstrap_state[\s\S]*FROM PUBLIC, anon, authenticated, service_role/);
assert.match(sql, /SET search_path = ''/);
assert.match(sql, /WHERE singleton = true\s+AND consumed = false/);
assert.match(sql, /IF FOUND THEN[\s\S]*INSERT INTO public\.smm_admins\(user_id\)/);
assert.doesNotMatch(sql, /NOT EXISTS\s*\(\s*SELECT 1 FROM public\.smm_admins/i);
assert.match(sql, /ALTER FUNCTION public\.smm_bootstrap_first_admin\(\) OWNER TO postgres/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.smm_bootstrap_first_admin\(\)[\s\S]*FROM PUBLIC, anon, authenticated, service_role/);
assert.match(sql, /SMM_BOOTSTRAP_LATCH_NOT_CONSUMED/);
assert.match(sql, /SMM_BOOTSTRAP_FUNCTION_SECURITY_MISMATCH/);
assert.match(sql, /SMM_BOOTSTRAP_TRIGGER_MISSING_OR_DUPLICATED/);
assert.equal((sql.match(/ROLLBACK;/g) || []).length, 1);
assert.ok(sql.trimEnd().endsWith("ROLLBACK;"));
assert.doesNotMatch(sql, /COMMIT;/);

console.log("P0_SMM_ADMIN_BOOTSTRAP_LATCH=PASS");
