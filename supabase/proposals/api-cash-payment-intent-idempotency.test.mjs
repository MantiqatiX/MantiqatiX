import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const api = await readFile(new URL("../functions/api/index.ts", import.meta.url), "utf8");
const authz = await readFile(new URL("../functions/api/authorization.mjs", import.meta.url), "utf8");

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

console.log("API_CASH_PAYMENT_INTENT_IDEMPOTENCY=PASS");
