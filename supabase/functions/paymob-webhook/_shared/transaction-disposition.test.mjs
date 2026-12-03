import test from "node:test";
import assert from "node:assert/strict";
import { classifyPaymobTransaction, extractPaymobHmac, validatePaymobTransaction } from "./transaction-disposition.mjs";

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

test("accepts a successful captured authorization", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ is_auth: true, is_capture: true, is_standalone_payment: false })),
    "SUCCEEDED",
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



test("does not settle a successful transaction without standalone or capture evidence", () => {
  assert.equal(
    classifyPaymobTransaction(callback({ is_standalone_payment: false, is_auth: false, is_capture: false })),
    "UNCONFIRMED",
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
