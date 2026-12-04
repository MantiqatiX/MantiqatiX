import assert from "node:assert/strict";
import test from "node:test";
import { extractPaymobOrderId, validatePaymobOrderBinding } from "./paymob-order-binding.mjs";

test("extracts the signed Paymob order ID from a consistent intention response", () => {
  assert.equal(extractPaymobOrderId({ intention_order_id: 12345, payment_keys: [{ order_id: 12345 }] }), "12345");
});

test("accepts the payment key order ID when the top-level field is absent", () => {
  assert.equal(extractPaymobOrderId({ payment_keys: [{ order_id: "98765" }] }), "98765");
});

test("rejects missing, malformed, and conflicting Paymob order IDs", () => {
  assert.equal(extractPaymobOrderId({ id: 123, client_secret: "secret" }), null);
  assert.equal(extractPaymobOrderId({ intention_order_id: "0" }), null);
  assert.equal(extractPaymobOrderId({ intention_order_id: "12x" }), null);
  assert.equal(extractPaymobOrderId({ intention_order_id: "123", payment_keys: [{ order_id: "456" }] }), null);
});

test("accepts only the exact signed order ID and expected merchant reference", () => {
  assert.deepEqual(validatePaymobOrderBinding({
    merchantReference: "intent-1",
    paymobOrderId: "12345",
    persistedOrderId: "12345",
    expectedMerchantReference: "intent-1",
  }), { ok: true, reason: null });
});

test("rejects a tampered merchant reference even when the signed order ID is valid", () => {
  const result = validatePaymobOrderBinding({
    merchantReference: "another-intent",
    paymobOrderId: "12345",
    persistedOrderId: "12345",
    expectedMerchantReference: "intent-1",
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "MERCHANT_REFERENCE_MISMATCH");
});

test("rejects a signed order ID that does not match the persisted order", () => {
  const result = validatePaymobOrderBinding({
    merchantReference: "intent-1",
    paymobOrderId: "12345",
    persistedOrderId: "67890",
    expectedMerchantReference: "intent-1",
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "PERSISTED_ORDER_ID_MISMATCH");
});

test("rejects missing persisted order IDs and invalid signed IDs", () => {
  assert.equal(validatePaymobOrderBinding({
    merchantReference: "intent-1", paymobOrderId: "12345", persistedOrderId: null,
    expectedMerchantReference: "intent-1",
  }).reason, "PERSISTED_ORDER_ID_MISSING");
  assert.equal(validatePaymobOrderBinding({
    merchantReference: "intent-1", paymobOrderId: "not-signed", persistedOrderId: "not-signed",
    expectedMerchantReference: "intent-1",
  }).reason, "SIGNED_ORDER_ID_INVALID");
});
