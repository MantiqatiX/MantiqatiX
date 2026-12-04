import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../functions/api/index.ts", import.meta.url), "utf8");
const authz = await readFile(new URL("../functions/api/authorization.mjs", import.meta.url), "utf8");
const cashSql = await readFile(new URL("./CASH_PAYMENT_CONFIRM_AUTHORIZATION_HARDENING.sql", import.meta.url), "utf8");

assert.match(api, /const publicKey = Deno\.env\.get\("SUPABASE_ANON_KEY"\)/);
assert.match(api, /createClient\(\s*supabaseUrl,\s*publicKey/);
assert.match(api, /supabaseUser\.rpc\("create_payment_intent_backend"/);
assert.match(api, /p_idempotency_key: String\(idempotencyKey\)/);
assert.match(api, /IDEMPOTENCY_CONFLICT/);
assert.match(api, /String\(idempotencyKey\)\.length > 128/);
assert.doesNotMatch(api, /const newIntent =/);
assert.doesNotMatch(api, /upsert\(newIntent/);
assert.match(authz, /const memberBranch = text\(membership\.branch_id\)/);
assert.match(authz, /if \(requestedBranch\) return !memberBranch \|\| memberBranch === requestedBranch/);
assert.match(authz, /function canCreatePaymentIntent/);
assert.match(api, /supabaseAdmin\.rpc\("confirm_cash_payment"/);
assert.match(authz, /function canConfirmCashPayment/);
assert.match(cashSql, /SECURITY DEFINER[\s\S]*SET search_path = ''/);
assert.match(cashSql, /FROM private\.platform_admins pa[\s\S]*pa\.user_id = p_user_id/);
assert.match(cashSql, /m\.tenant_id = v_intent\.tenant_id/);
assert.match(cashSql, /m\.branch_id IS NULL OR m\.branch_id = v_order\.branch_id/);
assert.match(cashSql, /m\.business_id = v_order\.business_id/);
assert.match(cashSql, /BUSINESS_OWNER/);
assert.match(cashSql, /REVOKE ALL ON FUNCTION public\.confirm_cash_payment[\s\S]*FROM PUBLIC, anon, authenticated/);
assert.match(cashSql, /GRANT EXECUTE ON FUNCTION public\.confirm_cash_payment[\s\S]*TO service_role/);
assert.ok(cashSql.indexOf("IF NOT v_is_authorized") < cashSql.indexOf("IF v_intent.status = 'SUCCEEDED'"),
  "cash confirmation must authorize the actor before returning an already-confirmed payment");

assert.match(cashSql, /BEGIN;[\s\S]*COMMIT;/);

console.log("API_CASH_PAYMENT_INTENT_IDEMPOTENCY=PASS");
