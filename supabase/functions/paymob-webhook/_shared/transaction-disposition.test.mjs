import test from "node:test";
import assert from "node:assert/strict";
import { classifyPaymobTransaction, extractPaymobHmac, isPaymobOrderBound, validatePaymobTransaction } from "./transaction-disposition.mjs";

const callback = (overrides = {}) => ({
  pending: false,
  success: true,
  error_occured: false,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_voided: false,
  is_standalone_payment: true,
  ...overrides,
});

test("accepts a successful standalone payment even when is_capture is false", () => {
  assert.equal(classifyPaymobTransaction(callback()), "SUCCEEDED");
});

test("does not settle a captured authorization until the full captured amount is independently verified", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ is_auth: true, is_capture: true, is_standalone_payment: false })),
    "CAPTURE_REQUIRES_RECONCILIATION",
  );
});

test("does not settle a pending provider action", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ pending: true, success: false })),
    "PENDING",
  );
});

test("keeps an authorization-only transaction unsettled until capture", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ is_auth: true, is_capture: false, is_standalone_payment: false })),
    "AUTHORIZED",
  );
});

test("classifies a completed unsuccessful transaction as failed", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ success: false, error_occured: true })),
    "FAILED",
  );
});

test("blocks refunded transactions from entering the settlement path", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ is_refunded: true })),
    "REVERSAL_REQUIRES_RECONCILIATION",
  );
});

test("blocks voided transactions from entering the settlement path", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ is_voided: true })),
    "REVERSAL_REQUIRES_RECONCILIATION",
  );
});

test("rejects missing or malformed authoritative state flags", () => {
  assert.equal(classifyPaymobTransaction({ pending: false }), "INVALID");
  assert.equal(classifyPaymobTransaction(callback({ is_refunded: "yes" })), "INVALID");
  assert.equal(classifyPaymobTransaction(null), "INVALID");
  assert.equal(classifyPaymobTransaction([]), "INVALID");
});



test("requires reconciliation for all non-standalone transactions, even without an explicit capture flag", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ is_standalone_payment: false, is_auth: false, is_capture: false })),
    "CAPTURE_REQUIRES_RECONCILIATION",
  );
});

test("blocks explicit refund and void action flags", () => {
  assert.equal(classifyPaymobTransaction(callback({ is_refund: true })), "REVERSAL_REQUIRES_RECONCILIATION");
  assert.equal(classifyPaymobTransaction(callback({ is_void: true })), "REVERSAL_REQUIRES_RECONCILIATION");
});

test("blocks partial refunds even when the parent refund flag is false", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ refunded_amount_cents: 1 })),
    "REVERSAL_REQUIRES_RECONCILIATION",
  );
});

test("rejects malformed refund amounts", () => {
  assert.equal(classifyPaymobTransaction(callback({ refunded_amount_cents: "not-a-number" })), "INVALID");
  assert.equal(classifyPaymobTransaction(callback({ refunded_amount_cents: -1 })), "INVALID");
});

test("validates transaction identity, order correlation, integer cents, and currency", () => {
  const tx = callback({ id: 12345, amount_cents: 5000, currency: "EGP" });
  const order = { id: 98765 };
  assert.equal(validatePaymobTransaction(tx, order), true);
  assert.equal(validatePaymobTransaction({ ...tx, id: "" }, order), false);
  assert.equal(validatePaymobTransaction(tx, {}), false);
  assert.equal(validatePaymobTransaction({ ...tx, amount_cents: "NaN" }, order), false);
  assert.equal(validatePaymobTransaction({ ...tx, amount_cents: 0 }, order), false);
  assert.equal(validatePaymobTransaction({ ...tx, amount_cents: 5.5 }, order), false);
  assert.equal(validatePaymobTransaction({ ...tx, amount_cents: "5e3" }, order), false);
  assert.equal(validatePaymobTransaction({ ...tx, id: {} }, order), false);
  assert.equal(validatePaymobTransaction(tx, { id: [] }), false);
  assert.equal(validatePaymobTransaction({ ...tx, currency: "EG" }, order), false);
});

test("correlates callbacks with the signed Paymob order ID, not the unsigned merchant reference", () => {
  assert.equal(isPaymobOrderBound("217503754", 217503754), true);
  assert.equal(isPaymobOrderBound("217503754", "217503754"), true);
  assert.equal(isPaymobOrderBound("another-order", 217503754), false);
  assert.equal(isPaymobOrderBound("", 217503754), false);
  assert.equal(isPaymobOrderBound("217503754", ""), false);
  assert.equal(isPaymobOrderBound({}, 217503754), false);
});

test("reads Paymob HMAC from the callback URL query parameter", () => {
  assert.equal(
    extractPaymobHmac("https://example.test/paymob?hmac=provider-signature", {}, {}),
    "provider-signature",
  );
});

test("prefers the URL HMAC over JSON body values", () => {
  assert.equal(
    extractPaymobHmac(
      "https://example.test/paymob?hmac=url-signature",
      { hmac: "body-signature" },
      { hmac: "obj-signature" },
    ),
    "url-signature",
  );
});

test("does not fall back to body HMAC when an empty query parameter is supplied", () => {
  assert.equal(
    extractPaymobHmac("https://example.test/paymob?hmac=", { hmac: "body-signature" }, {}),
    "",
  );
});

test("supports legacy body HMAC fallback only when the URL has no HMAC parameter", () => {
  assert.equal(
    extractPaymobHmac("https://example.test/paymob", { hmac: "legacy-body-signature" }, {}),
    "legacy-body-signature",
  );
  assert.equal(
    extractPaymobHmac("https://example.test/paymob", {}, { hmac: "legacy-object-signature" }),
    "legacy-object-signature",
  );
  assert.equal(extractPaymobHmac("https://example.test/paymob", {}, {}), "");
});

test("does not settle Auth/Capture callbacks until captured amount is independently verified", () => {
  assert.equal(
    classifyPaymobTransaction(callback({
      is_auth: true,
      is_capture: true,
      is_standalone_payment: false,
    })),
    "CAPTURE_REQUIRES_RECONCILIATION",
  );
  assert.equal(
    classifyPaymobTransaction(callback({
      is_auth: false,
      is_capture: true,
      is_standalone_payment: false,
    })),
    "CAPTURE_REQUIRES_RECONCILIATION",
  );
  assert.equal(
    classifyPaymobTransaction(callback({
      is_auth: false,
      is_capture: false,
      is_standalone_payment: false,
    })),
    "CAPTURE_REQUIRES_RECONCILIATION",
  );
});

test("audit payload excludes card suffixes, HMAC, payment tokens, redirect URL and billing data", async () => {
  const { buildPaymobAuditPayload } = await import("./transaction-disposition.mjs");
  const payload = buildPaymobAuditPayload(
    {
      type: "TRANSACTION",
      hmac: "secret-hmac",
      obj: {
        payment_key_claims: {
          payment_token: "sensitive-payment-token",
          billing_data: { email: "private@example.test" },
        },
        data: { redirect_url: "https://accept.example/checkout?payment_token=sensitive-payment-token" },
      },
    },
    {
      id: 123,
      amount_cents: 25000,
      currency: "EGP",
      success: true,
      source_data: { type: "card", pan: "1234", sub_type: "VISA" },
    },
    { id: 456, merchant_order_id: "ledger-789" },
  );

  assert.equal(payload.provider, "PAYMOB");
  assert.equal(payload.transaction.order_id, 456);
  assert.equal(payload.transaction.merchant_order_id, "ledger-789");
  assert.equal(payload.transaction.source_data_type, "card");
  const serialized = JSON.stringify(payload);
  for (const forbidden of [
    "secret-hmac",
    "sensitive-payment-token",
    "redirect_url",
    "payment_key_claims",
    "billing_data",
    "private@example.test",
    '"pan"',
    "1234",
  ]) {
    assert.equal(serialized.includes(forbidden), false, forbidden);
  }
});

test("reads bounded JSON and rejects oversized or malformed request bodies", async () => {
  const { readBoundedPaymobJson } = await import("./transaction-disposition.mjs");
  const valid = new Request("https://example.test/paymob", {
    method: "POST",
    body: JSON.stringify({ type: "TRANSACTION", obj: { id: 42 } }),
  });
  assert.deepEqual(await readBoundedPaymobJson(valid), {
    type: "TRANSACTION",
    obj: { id: 42 },
  });

  const oversized = new Request("https://example.test/paymob", {
    method: "POST",
    body: JSON.stringify({ data: "x".repeat(100) }),
  });
  await assert.rejects(readBoundedPaymobJson(oversized, 32), /PAYMOB_BODY_TOO_LARGE/);

  const malformed = new Request("https://example.test/paymob", {
    method: "POST",
    body: "{",
  });
  await assert.rejects(readBoundedPaymobJson(malformed), /PAYMOB_BODY_INVALID_JSON/);
});
