import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { classifyMantigoPaymentIntentState } from "./_shared/intent-disposition.mjs";

const ledger = (overrides = {}) => ({
  payment_status: "REQUIRED",
  provider: null,
  provider_intent_id: null,
  metadata: {},
  ...overrides,
});

test("allows exactly one reservation from an unpaid REQUIRED ledger", () => {
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger()), { action: "RESERVE" });
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({ provider: "PAYMOB" })), { action: "RESERVE" });
});

test("reuses only a persisted pending Paymob intent with both provider id and client secret", () => {
  assert.deepEqual(
    classifyMantigoPaymentIntentState(ledger({
      payment_status: "PENDING",
      provider: "PAYMOB",
      provider_intent_id: "intent-123",
      metadata: { paymob_client_secret: "client-secret", paymob_intention_order_id: "12345" },
    })),
    { action: "REUSE", providerIntentId: "intent-123", providerOrderId: "12345", clientSecret: "client-secret" }
  );
});

test("requires a persisted Paymob order ID before reusing an existing intent", () => {
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({
    payment_status: "PENDING",
    provider: "PAYMOB",
    provider_intent_id: "intent-123",
    metadata: { paymob_client_secret: "client-secret" },
  })), { action: "RECONCILIATION_REQUIRED" });
});

test("blocks pending or partially persisted intents for reconciliation instead of creating duplicates", () => {
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({ payment_status: "PENDING" })), { action: "RECONCILIATION_REQUIRED" });
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({
    payment_status: "PENDING", provider: "PAYMOB", provider_intent_id: "intent-123", metadata: {}
  })), { action: "RECONCILIATION_REQUIRED" });
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({
    provider: "PAYMOB", provider_intent_id: "intent-123", metadata: {}
  })), { action: "RECONCILIATION_REQUIRED" });
});

test("rejects final states and provider mismatches", () => {
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({ payment_status: "PAID" })), { action: "REJECT" });
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({ provider: "CASH" })), { action: "RECONCILIATION_REQUIRED" });
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({ metadata: { paymob_intent_request_id: "previous-request" } })), { action: "RECONCILIATION_REQUIRED" });
  assert.deepEqual(classifyMantigoPaymentIntentState(ledger({ metadata: { paymob_intent_state: "RECONCILIATION_REQUIRED" } })), { action: "RECONCILIATION_REQUIRED" });
  assert.deepEqual(classifyMantigoPaymentIntentState(null), { action: "NOT_FOUND" });
});

test("reserves before contacting Paymob and persists the response before returning a client secret", async () => {
  const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");
  const reservation = source.indexOf('payment_status: "PENDING"');
  const providerCall = source.indexOf('fetch("https://accept.paymob.com/v1/intention/"');
  const persistence = source.indexOf("paymob_client_secret: clientSecret");
  const response = source.indexOf("clientSecret,", persistence);
  assert.ok(reservation >= 0 && providerCall > reservation, "ledger reservation must happen before the external provider call");
  assert.ok(persistence > providerCall && response > persistence, "the client secret must be persisted before it is returned");
  assert.match(source, /\.eq\("payment_status",\s*"REQUIRED"\)[\s\S]*?\.is\("provider_intent_id",\s*null\)/);
  assert.match(source, /\.contains\("metadata",\s*\{\s*paymob_intent_request_id:\s*requestId\s*\}\)/);
  assert.match(source, /if\s*\(!reservation\)/);
  assert.match(source, /if\s*\(completionError\s*\|\|\s*!completed\)/);
  assert.match(source, /paymob_intent_observed_provider_id/);
  assert.match(source, /PAYMENT_INTENT_RECONCILIATION_REQUIRED/);
});

test("allows the current Pages origin while retaining the legacy origin", async () => {
  const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");
  assert.match(source, /https:\/\/mantiqatix\.github\.io/);
  assert.doesNotMatch(source, /https:\/\/islamnagy2022-eng\.github\.io/);
});
