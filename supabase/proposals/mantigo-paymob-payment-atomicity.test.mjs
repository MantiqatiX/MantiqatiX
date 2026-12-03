import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./MANTIGO_PAYMOB_PAYMENT_ATOMICITY.sql", import.meta.url), "utf8");
const webhook = await readFile(new URL("../functions/paymob-webhook/index.ts", import.meta.url), "utf8");

const functionStart = sql.indexOf("CREATE OR REPLACE FUNCTION public.process_verified_mantigo_paymob_callback(");
assert.notEqual(functionStart, -1);
const functionEnd = sql.indexOf("$function$;", functionStart);
assert.notEqual(functionEnd, -1);
const body = sql.slice(functionStart, functionEnd + "$function$;".length);

const mantigoStart = webhook.indexOf('const {data:mantigoByRef,error:mantigoRefError}=');
const mantigoEnd = webhook.indexOf('const {data:intentByRef}', mantigoStart);
assert.ok(mantigoStart >= 0 && mantigoEnd > mantigoStart, "MantiGO webhook branch must remain identifiable");
const mantigoBranch = webhook.slice(mantigoStart, mantigoEnd);

test("atomic MantiGO callback RPC is SECURITY DEFINER with an empty search_path", () => {
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path TO ''/);
  assert.match(body, /p_signature_verified IS DISTINCT FROM true/);
});

test("MantiGO payment row is locked and amount/currency are revalidated server-side", () => {
  assert.match(body, /FROM public\.mantigo_financial_ledger[\s\S]*?FOR UPDATE/);
  assert.match(body, /MANTIGO_AMOUNT_CURRENCY_MISMATCH/);
  assert.match(body, /MANTIGO_PAYMENT_PROVIDER_MISMATCH/);
  assert.match(body, /coalesce\(v_ledger\.provider_intent_id, ''\) = ''/);
  assert.match(body, /v_ledger\.metadata ->> 'paymob_intention_order_id'/);
  assert.match(body, /<> p_provider_order_id/);
  assert.doesNotMatch(body, /v_ledger\.provider_intent_id <> p_provider_order_id/);
  assert.match(body, /MANTIGO_PROVIDER_ORDER_MISMATCH/);
  // The callback order ID is a different identifier; preserve the Paymob Intent ID (pi_*).
  assert.doesNotMatch(body, /provider_intent_id\\s*=\\s*p_provider_order_id/);
  assert.match(body, /metadata ->> 'paymob_intention_order_id'/);
});
test("provider event is atomic and never misuses payment_intent_id for a MantiGO ledger id", () => {
  assert.match(body, /MANTIGO_RIDE_PAYMENT/);
  assert.match(body, /payment_intent_id,[\s\S]*?VALUES \([\s\S]*?NULL, p_external_event_id/);
  assert.match(body, /ON CONFLICT \(provider, external_event_id\) DO NOTHING/);
  assert.match(body, /MANTIGO_PROVIDER_EVENT_REPLAY_MISMATCH/);
  assert.match(body, /payment_reference = p_external_event_id/);
});

test("final-state conflicts are recorded for reconciliation and never downgrade the ledger", () => {
  assert.match(body, /payment_status NOT IN \('PENDING', v_next_status\)/);
  assert.match(body, /RECONCILIATION_REQUIRED/);
  assert.match(body, /MANTIGO_PAYMENT_FINAL_STATE_CONFLICT/);
  assert.match(body, /WHERE id = p_ledger_id[\s\S]*?AND payment_status = 'PENDING'/);
});

test("legacy event-before-ledger failures can be recovered without inserting a second event", () => {
  assert.match(body, /v_existing\.status IN \('PAID', 'FAILED'\) AND v_ledger\.payment_status = 'PENDING'/);
  assert.match(body, /recovered_legacy_event/);
  assert.match(body, /MANTIGO_LEGACY_EVENT_RECOVERY_RACE/);
});

test("existing event and ledger state conflicts are explicitly quarantined", () => {
  assert.match(body, /MANTIGO_PROVIDER_EVENT_LEDGER_STATE_CONFLICT/);
  assert.match(body, /SET status = 'RECONCILIATION_REQUIRED'/);
  assert.match(body, /reconciliation_required', true/);
});

test("RPC execution is restricted to service_role", () => {
  assert.match(sql, /FROM PUBLIC/);
  assert.match(sql, /FROM anon/);
  assert.match(sql, /FROM authenticated/);
  assert.match(sql, /TO service_role/);
});

test("all Paymob entity lookups rebind unsigned merchant_order_id to signed order.id", () => {
  assert.match(webhook, /isPaymobOrderBound\(sub\.provider_order_id,paymobOrderId\)/);
  assert.match(webhook, /isPaymobOrderBound\(digital\.provider_order_id,paymobOrderId\)/);
  assert.match(webhook, /isPaymobOrderBound\(storedOrderReference\.paymob_intention_order_id,paymobOrderId\)/);
  assert.match(webhook, /isPaymobOrderBound\(intent\.provider_order_id,paymobOrderId\)/);
  assert.match(webhook, /\.eq\("provider","PAYMOB"\)\.eq\("id",merchantRef\)/);
});

test("subscription failure callbacks cannot acknowledge a conflicting final state", () => {
  assert.match(webhook, /SUBSCRIPTION_STATE_CONFLICT_REQUIRES_RECONCILIATION/);
  assert.match(webhook, /select\("status"\)\.eq\("id",sub\.id\)/);
});

test("webhook delegates MantiGO persistence to the atomic RPC", () => {
  assert.match(mantigoBranch, /admin\.rpc\("process_verified_mantigo_paymob_callback"/);
  assert.doesNotMatch(mantigoBranch, /from\("payment_provider_events"\)\.insert/);
  assert.doesNotMatch(mantigoBranch, /from\("mantigo_financial_ledger"\)\.update/);
  assert.match(mantigoBranch, /reconciliation_required/);
});

test("webhook never persists the raw card callback payload through the MantiGO RPC", () => {
  assert.doesNotMatch(mantigoBranch, /p_raw_payload:\s*raw/);
});

test("webhook bounds request JSON, rejects wrong callback types and uses redacted audit payloads", () => {
  assert.match(webhook, /readBoundedPaymobJson\(req\)/);
  assert.match(webhook, /PAYMOB_BODY_TOO_LARGE/);
  assert.match(webhook, /UNSUPPORTED_CALLBACK_TYPE/);
  assert.match(webhook, /buildPaymobAuditPayload\(raw,obj,order\)/);
  assert.match(webhook, /p_raw_payload:auditPayload/);
  assert.match(webhook, /raw_payload:auditPayload/);
  assert.doesNotMatch(webhook, /p_raw_payload:\s*raw/);
  assert.doesNotMatch(webhook, /raw_payload:\s*raw/);
});

test("MantiGO ledger resolution uses its distinct Paymob order metadata, not provider intention ID", () => {
  assert.match(mantigoBranch, /metadata->>paymob_intention_order_id/);
  assert.match(body, /metadata ->> 'paymob_intention_order_id'/);
  assert.doesNotMatch(body, /provider_intent_id\s*<>\s*p_provider_order_id/);
});

test("Auth/Capture and partial captures cannot settle without independently verified captured amount", () => {
  assert.match(webhook, /CAPTURE_REQUIRES_RECONCILIATION/);
  assert.match(webhook, /PAYMOB_CAPTURE_REQUIRES_RECONCILIATION/);
});

test("normal payment failure callbacks cannot replay an event against a different payment intent", () => {
  assert.match(webhook, /existing\.payment_intent_id!==intent\.id/);
  assert.match(webhook, /PAYMENT_PROVIDER_EVENT_REPLAY_MISMATCH/);
  assert.match(webhook, /\.eq\("status","PENDING"\)/);
  assert.match(webhook, /PAYMENT_STATE_CONFLICT_REQUIRES_RECONCILIATION/);
});
