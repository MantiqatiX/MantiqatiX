import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./SECURITY_DEFINER_TRUSTED_SEARCH_PATHS.sql", import.meta.url), "utf8");
const names = ["admin_create_global_ad","claim_digital_page_payment_intent_backend","create_education_request_backend","create_indrive_bid_backend","create_indrive_request_backend","create_job_backend","create_medical_appointment_backend","finalize_digital_page_payment_intent_backend","fulfill_digital_page_publish","mark_notifications_read_backend","release_digital_page_payment_intent_claim_backend","submit_job_application_backend","update_medical_appointment_status_backend"];

for (const name of names) {
  const start = sql.indexOf("ALTER FUNCTION public." + name + "(");
  assert.notEqual(start, -1, name + " must be included");
  const setting = sql.indexOf("SET search_path TO 'pg_catalog, public, auth'", start);
  assert.ok(setting > start && setting - start < 500, name + " must use the trusted search_path");
}
assert.equal((sql.match(/SET search_path TO 'pg_catalog, public, auth'/g) || []).length, names.length);
assert.doesNotMatch(sql, /SET search_path[^;]*pg_temp/);
assert.ok(sql.includes("BEGIN;") && sql.includes("COMMIT;"));

console.log("SECURITY_DEFINER_TRUSTED_SEARCH_PATHS=PASS");
