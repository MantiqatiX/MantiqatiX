import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./PAYMOB_MANTIGO_ATOMIC_WEBHOOK.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../functions/paymob-webhook/index.ts", import.meta.url), "utf8");
const start = edge.indexOf(" const {data:mantigo}");
const end = edge.indexOf("const {data:intentByRef}", start);
assert.ok(start >= 0 && end > start, "Mantigo branch must remain present");
const branch = edge.slice(start, end);

assert.match(sql, /CREATE OR REPLACE FUNCTION public\.process_verified_mantigo_payment/);
assert.match(sql, /SECURITY DEFINER[\s\S]*SET search_path = ''/);
assert.match(sql, /p_signature_verified IS DISTINCT FROM true/);
assert.match(sql, /pg_catalog\.pg_advisory_xact_lock/);
assert.match(sql, /FOR UPDATE/);
assert.match(sql, /payment_provider_events[\s\S]*ON CONFLICT \(provider, external_event_id\) DO NOTHING/);
assert.match(sql, /MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH/);
assert.match(sql, /payment_status = 'PENDING'/);
assert.match(sql, /INSERT INTO public\.notifications[\s\S]*ON CONFLICT \(id\) DO NOTHING/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.process_verified_mantigo_payment[\s\S]*FROM PUBLIC, anon, authenticated/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.process_verified_mantigo_payment[\s\S]*TO service_role/);

assert.match(branch, /admin\.rpc\("process_verified_mantigo_payment"/);
assert.match(branch, /p_signature_verified:true/);
assert.match(branch, /p_raw_payload:raw/);
assert.doesNotMatch(branch, /payment_provider_events/);
assert.doesNotMatch(branch, /mantigo_financial_ledger"\)\.update/);
assert.doesNotMatch(branch, /notifications"\)\.insert/);


const intentStart = edge.indexOf("const {data:intentByRef}");
assert.ok(intentStart >= 0, "regular payment-intent branch must remain present");
const intentBranch = edge.slice(intentStart);
assert.match(sql, /CREATE OR REPLACE FUNCTION public\\.process_failed_provider_payment/);
assert.match(sql, /p_provider <> 'PAYMOB' OR p_event_type <> 'TRANSACTION'/);
assert.match(sql, /payment_status|payment_intents/);
assert.match(sql, /payment_intents[\\s\\S]*status = 'FAILED'/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\\.process_failed_provider_payment[\\s\\S]*FROM PUBLIC, anon, authenticated/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\\.process_failed_provider_payment[\\s\\S]*TO service_role/);
assert.match(intentBranch, /admin\\.rpc\\("process_failed_provider_payment"/);
assert.match(intentBranch, /admin\\.rpc\\("process_verified_provider_payment"/);
assert.doesNotMatch(intentBranch, /payment_provider_events/);
assert.doesNotMatch(intentBranch, /payment_intents"\\)\\.update/);

console.log("PAYMOB_ATOMIC_WEBHOOK_PROCESSING=PASS");
