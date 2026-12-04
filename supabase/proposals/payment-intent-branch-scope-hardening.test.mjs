import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./PAYMENT_INTENT_BRANCH_SCOPE_HARDENING.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../functions/payment-intent/index.ts", import.meta.url), "utf8");
const edge = await readFile(new URL("../functions/payment-intent/index.ts", import.meta.url), "utf8");

assert.match(sql, /ALTER FUNCTION public\.create_payment_intent_backend[\s\S]*search_path TO 'pg_catalog, public, auth'/);
assert.match(sql, /CREATE OR REPLACE FUNCTION public\.create_payment_intent_backend/);
assert.match(sql, /m\.branch_id IS NULL OR m\.branch_id = v_order\.branch_id/);
assert.equal((sql.match(/m\.branch_id IS NULL OR m\.branch_id = v_order\.branch_id/g)||[]).length, 2);
assert.match(sql, /m\.business_id = v_order\.business_id OR m\.business_id IS NULL/);
assert.match(sql, /m\.role IN \('OWNER', 'ADMIN', 'MANAGER', 'FINANCE', 'ACCOUNTANT', 'FINANCE_MANAGER'\)/);
assert.match(sql, /pg_advisory_xact_lock/);
assert.match(sql, /public\.tenant_payment_methods/);
assert.match(sql, /tpm\.is_enabled IS TRUE/);
assert.match(sql, /p_tenant_id IS NULL/);
assert.match(sql, /p_amount IS NULL/);
assert.match(sql, /length\(p_idempotency_key\) > 128/);
assert.match(edge, /idempotencyKey\.length > 128/);
assert.ok(sql.indexOf("SELECT * INTO v_existing") < sql.indexOf("IF upper(COALESCE(v_order.status"));
assert.match(sql, /v_existing.status IN \('CREATED', 'PENDING'\)/);
assert.match(sql, /FOR UPDATE/);
assert.match(sql, /v_existing\.provider IS DISTINCT FROM p_provider/);
assert.match(sql, /v_existing\.payment_method IS DISTINCT FROM p_payment_method/);
assert.match(sql, /v_existing\.pricing_version IS DISTINCT FROM v_order\.pricing_version/);
assert.match(sql, /v_order\.total_amount IS NULL OR v_order\.total IS NULL/);
assert.match(sql, /IDEMPOTENCY_CONFLICT/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.create_payment_intent_backend[\s\S]*FROM PUBLIC, anon/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.create_payment_intent_backend[\s\S]*TO authenticated/);
assert.match(edge, /userClient\.rpc\("create_payment_intent_backend"/);
assert.match(edge, /p_order_id: order\.id/);

console.log("PAYMENT_INTENT_BRANCH_SCOPE_HARDENING=PASS");
