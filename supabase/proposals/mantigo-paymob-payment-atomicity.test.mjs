import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const sql = await readFile(new URL("./MANTIGO_PAYMOB_PAYMENT_ATOMICITY.sql", import.meta.url), "utf8");
const webhook = await readFile(new URL("../functions/paymob-webhook/index.ts", import.meta.url), "utf8");
const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.process_verified_mantigo_paymob_callback(");
assert.notEqual(start, -1);
const end = sql.indexOf("$function$;", start);
assert.notEqual(end, -1);
const body = sql.slice(start, end + "$function$;".length);
const mantigoStart = webhook.indexOf('const {data:mantigo}=');
const mantigoEnd = webhook.indexOf('if(mantigo){', mantigoStart);
assert.ok(mantigoStart >= 0 && mantigoEnd > mantigoStart);
const mantigoLookup = webhook.slice(mantigoStart, mantigoEnd);
const branchEnd = webhook.indexOf('const {data:intent}=', mantigoEnd);
assert.ok(branchEnd > mantigoEnd);
const mantigoBranch = webhook.slice(mantigoStart, branchEnd);

test("atomic MantiGO RPC uses SECURITY DEFINER and empty search_path", () => {
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path TO ''/);
  assert.match(body, /p_signature_verified IS DISTINCT FROM true/);
});
test("local ledger is correlated only by HMAC-signed order.id", () => {
  assert.match(mantigoLookup, /metadata->>paymob_intention_order_id/);
  assert.match(mantigoLookup, /provider.*PAYMOB/);
  assert.doesNotMatch(mantigoLookup, /merchant_order_id|merchantRef|\.eq\("id"/);
  assert.match(body, /metadata ->> 'paymob_intention_order_id'/);
  assert.doesNotMatch(body, /provider_intent_id <> p_provider_order_id/);
  assert.doesNotMatch(body, /provider_intent_id = p_provider_order_id/);
});
test("RPC revalidates amount/currency and locks the target ledger", () => {
  assert.match(body, /FROM public\.mantigo_financial_ledger[\s\S]*?FOR UPDATE/);
  assert.match(body, /MANTIGO_AMOUNT_CURRENCY_MISMATCH/);
  assert.match(body, /MANTIGO_PAYMOB_ORDER_MISMATCH/);
  assert.match(body, /p_external_event_id IS DISTINCT FROM \('paymob:' \|\| p_provider_transaction_id\)/);
});
test("provider event and financial state are atomic and respect the payment_intent FK", () => {
  assert.match(body, /payment_intent_id,[\s\S]*?NULL, p_external_event_id/);
  assert.match(body, /ON CONFLICT \(provider, external_event_id\) DO NOTHING/);
  assert.match(body, /MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH/);
  assert.match(body, /raw_payload ->> 'ledger_id'/);
  assert.doesNotMatch(body, /raw_payload #>> .*merchant_order_id/);
});
test("new callbacks against final payment states are always reconciliation cases", () => {
  assert.match(body, /IF v_ledger\.payment_status <> 'PENDING' THEN/);
  assert.match(body, /RECONCILIATION_REQUIRED/);
  assert.match(body, /MANTIGO_PAYMENT_FINAL_STATE_CONFLICT/);
  assert.match(body, /AND payment_status = 'PENDING'/);
});
test("successful card payment locks commission and readies settlement", () => {
  assert.match(body, /mantigo_financial_config/);
  assert.match(body, /commission_amount = v_commission/);
  assert.match(body, /captain_net_amount = v_captain_net/);
  assert.match(body, /settlement_status = 'READY'/);
  assert.match(body, /payment_method = 'CARD'/);
  assert.doesNotMatch(body, /provider_intent_id = p_provider_order_id/);
});
test("RPC execution is service_role-only", () => {
  assert.match(sql, /FROM PUBLIC/);
  assert.match(sql, /FROM anon/);
  assert.match(sql, /FROM authenticated/);
  assert.match(sql, /TO service_role/);
});
test("webhook delegates MantiGO writes only to the atomic RPC", () => {
  assert.match(mantigoBranch, /admin\.rpc\("process_verified_mantigo_paymob_callback"/);
  assert.doesNotMatch(mantigoBranch, /from\("payment_provider_events"\)\.insert/);
  assert.doesNotMatch(mantigoBranch, /from\("mantigo_financial_ledger"\)\.update/);
  assert.match(mantigoBranch, /reconciliation_required/);
  assert.match(mantigoBranch, /processMError/);
});
test("MantiGO event stores a minimal payment projection, never raw card callback", () => {
  assert.doesNotMatch(mantigoBranch, /p_raw_payload:\s*raw/);
  assert.match(body, /'ledger_id', p_ledger_id/);
  assert.match(body, /'provider_order_id', p_provider_order_id/);
});
