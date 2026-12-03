const parseBoolean = (value) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return null;
};

export function isPaymobOrderBound(storedProviderOrderId, signedCallbackOrderId) {
  const validReference = (value) =>
    (typeof value === "string" && value.trim().length > 0 && value.trim().length <= 128) ||
    (typeof value === "number" && Number.isSafeInteger(value) && value > 0);
  if (!validReference(storedProviderOrderId) || !validReference(signedCallbackOrderId)) return false;
  return String(storedProviderOrderId).trim() === String(signedCallbackOrderId).trim();
}

export function validatePaymobTransaction(transaction, order) {
  if (!transaction || typeof transaction !== "object" || Array.isArray(transaction)) return false;
  if (!order || typeof order !== "object" || Array.isArray(order)) return false;

  const validReference = (value) =>
    (typeof value === "string" && value.trim().length > 0 && value.trim().length <= 128) ||
    (typeof value === "number" && Number.isSafeInteger(value) && value > 0);
  if (!validReference(transaction.id) || !validReference(order.id)) return false;

  const rawCents = transaction.amount_cents;
  const cents = typeof rawCents === "number"
    ? rawCents
    : typeof rawCents === "string" && /^\d+$/.test(rawCents.trim())
    ? Number(rawCents.trim())
    : Number.NaN;
  if (!Number.isSafeInteger(cents) || cents <= 0) return false;

  const currency = typeof transaction.currency === "string" ? transaction.currency.trim().toUpperCase() : "";
  return /^[A-Z]{3}$/.test(currency);
}

/**
 * Classify an HMAC-verified Paymob transaction callback before any payment,
 * subscription, digital-page, or financial-ledger mutation.
 */
export function classifyPaymobTransaction(transaction) {
  if (!transaction || typeof transaction !== "object" || Array.isArray(transaction)) return "INVALID";

  const requiredFlags = [
    "pending", "success", "error_occured", "is_auth", "is_capture",
    "is_standalone_payment", "is_refunded", "is_voided",
  ];
  const flags = {};
  for (const key of requiredFlags) {
    flags[key] = parseBoolean(transaction[key]);
    if (flags[key] === null) return "INVALID";
  }

  if (flags.pending) return "PENDING";

  // Refunded/voided parent callbacks and partial refunds are not settlement events.
  for (const key of ["is_refund", "is_void"]) {
    if (Object.prototype.hasOwnProperty.call(transaction, key)) {
      const actionFlag = parseBoolean(transaction[key]);
      if (actionFlag === null) return "INVALID";
      if (actionFlag) return "REVERSAL_REQUIRES_RECONCILIATION";
    }
  }
  if (flags.is_refunded || flags.is_voided) return "REVERSAL_REQUIRES_RECONCILIATION";
  if (transaction.refunded_amount_cents !== null && transaction.refunded_amount_cents !== undefined) {
    const refundedCents = Number(transaction.refunded_amount_cents);
    if (!Number.isSafeInteger(refundedCents) || refundedCents < 0) return "INVALID";
    if (refundedCents > 0) return "REVERSAL_REQUIRES_RECONCILIATION";
  }

  if (flags.error_occured || !flags.success) return "FAILED";
  if (flags.is_auth && !flags.is_capture) return "AUTHORIZED";

  // Auth/Capture can be partially captured. Paymob documents captured_amount
  // separately from the HMAC-covered fields, so the callback alone cannot
  // prove that the full order amount was captured. Require a provider inquiry
  // or a separately verified settlement reconciliation before crediting it.
  if (flags.is_capture || !flags.is_standalone_payment) {
    return "CAPTURE_REQUIRES_RECONCILIATION";
  }

  // A completed standalone payment is the only payment disposition settled
  // directly from the signed callback without an additional provider inquiry.
  if (flags.is_standalone_payment) return "SUCCEEDED";
  return "UNCONFIRMED";
}

export function extractPaymobHmac(requestUrl, payload, transaction) {
  try {
    const queryValue = new URL(requestUrl).searchParams.get("hmac");
    if (queryValue !== null) return queryValue;
  } catch {
    return "";
  }
  for (const candidate of [payload?.hmac, transaction?.hmac]) {
    if (typeof candidate === "string") return candidate;
  }
  return "";
}

/**
 * Build a minimal audit projection for payment-provider callbacks.
 * Raw callbacks may contain a payment token, redirect URL, billing data,
 * card suffix and an HMAC value; none of those belong in event JSONB.
 */
export function buildPaymobAuditPayload(raw, transaction, order) {
  const scalar = (value) => {
    if (typeof value === "string") return value.slice(0, 160);
    if (typeof value === "number" && Number.isSafeInteger(value)) return value;
    if (typeof value === "boolean") return value;
    return null;
  };

  return {
    provider: "PAYMOB",
    callback_type: scalar(raw?.type),
    transaction: {
      id: scalar(transaction?.id),
      order_id: scalar(order?.id),
      merchant_order_id: scalar(order?.merchant_order_id),
      amount_cents: scalar(transaction?.amount_cents),
      currency: scalar(transaction?.currency),
      created_at: scalar(transaction?.created_at),
      integration_id: scalar(transaction?.integration_id),
      profile_id: scalar(transaction?.profile_id),
      owner: scalar(transaction?.owner),
      pending: scalar(transaction?.pending),
      success: scalar(transaction?.success),
      error_occured: scalar(transaction?.error_occured),
      is_auth: scalar(transaction?.is_auth),
      is_capture: scalar(transaction?.is_capture),
      is_standalone_payment: scalar(transaction?.is_standalone_payment),
      is_refunded: scalar(transaction?.is_refunded),
      refunded_amount_cents: scalar(transaction?.refunded_amount_cents),
      is_voided: scalar(transaction?.is_voided),
      is_void: scalar(transaction?.is_void),
      is_refund: scalar(transaction?.is_refund),
      source_data_type: scalar(transaction?.source_data?.type),
      source_data_sub_type: scalar(transaction?.source_data?.sub_type),
    },
  };
}

/**
 * Read callback JSON with a hard byte ceiling before parsing. Content-Length
 * is only an early rejection hint; the streaming byte count is authoritative.
 */
export async function readBoundedPaymobJson(request, maxBytes = 256 * 1024) {
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new Error("PAYMOB_BODY_TOO_LARGE");
  }
  if (!request.body) throw new Error("PAYMOB_BODY_EMPTY");

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("PAYMOB_BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total === 0) throw new Error("PAYMOB_BODY_EMPTY");

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("PAYMOB_BODY_INVALID_UTF8");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("PAYMOB_BODY_INVALID_JSON");
  }
}
