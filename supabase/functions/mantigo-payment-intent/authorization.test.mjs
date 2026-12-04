import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source=await readFile(new URL("./index.ts",import.meta.url),"utf8");
assert.match(source,/String\(ledger\.payment_status\)!=="REQUIRED"/);
assert.doesNotMatch(source,/\["REQUIRED","PENDING"\]/);
assert.match(source,/\.eq\("payment_status","REQUIRED"\)\.select\("id"\)\.maybeSingle\(\)/);
assert.match(source,/if\(!updatedLedger\)return json\(\{error:"PAYMENT_INTENT_STATE_CHANGED_RETRY"\},409,requestId\)/);
assert.match(source,/ledger\.provider==="PAYMOB"&&ledger\.provider_intent_id&&metadata\.paymob_client_secret/);
console.log("MANTIGO_PAYMENT_INTENT_PERSISTENCE_GUARD=PASS");

assert.match(source,/const allowedOrigin="https:\/\/mantiqatix\.github\.io"/);
assert.doesNotMatch(source,/islamnagy2022-eng\.github\.io/);
assert.match(source,/origin&&origin!==allowedOrigin/);
console.log("MANTIGO_PAYMENT_INTENT_CANONICAL_CORS=PASS");
