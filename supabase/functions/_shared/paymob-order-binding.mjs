export function extractPaymobOrderId(provider) {
  if (!provider || typeof provider !== "object") return null;
  const intentionOrderId = String(provider.intention_order_id ?? "").trim();
  const paymentKeyOrderId = String(provider.payment_keys?.[0]?.order_id ?? "").trim();
  const candidate = intentionOrderId || paymentKeyOrderId;
  if (!/^[1-9][0-9]{0,19}$/.test(candidate)) return null;
  if (intentionOrderId && paymentKeyOrderId && intentionOrderId !== paymentKeyOrderId) return null;
  return candidate;
}

export function validatePaymobOrderBinding({
  merchantReference,
  paymobOrderId,
  persistedOrderId,
  expectedMerchantReference,
}) {
  const signedOrderId = String(paymobOrderId ?? "").trim();
  const storedOrderId = String(persistedOrderId ?? "").trim();
  const receivedReference = String(merchantReference ?? "").trim();
  const expectedReference = String(expectedMerchantReference ?? "").trim();

  if (!/^[1-9][0-9]{0,19}$/.test(signedOrderId)) {
    return { ok: false, reason: "SIGNED_ORDER_ID_INVALID" };
  }
  if (!storedOrderId) return { ok: false, reason: "PERSISTED_ORDER_ID_MISSING" };
  if (storedOrderId !== signedOrderId) return { ok: false, reason: "PERSISTED_ORDER_ID_MISMATCH" };
  if (!expectedReference || receivedReference !== expectedReference) {
    return { ok: false, reason: "MERCHANT_REFERENCE_MISMATCH" };
  }
  return { ok: true, reason: null };
}
