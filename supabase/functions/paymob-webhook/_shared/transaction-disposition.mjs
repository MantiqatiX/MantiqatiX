const parseBoolean = (value) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return null;
};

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
    : typeof rawCents === "string" && /^\\d+$/.test(rawCents.trim())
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

  // Standalone payments can succeed with is_capture=false. Non-standalone
  // transactions require an explicit capture signal before settlement.
  if (flags.is_standalone_payment || flags.is_capture) return "SUCCEEDED";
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
