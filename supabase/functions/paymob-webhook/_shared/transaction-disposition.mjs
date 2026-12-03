const parseBoolean = (value) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return null;
};
const isPaymobId = (value) => {
  if (typeof value === "number") return Number.isSafeInteger(value) && value > 0;
  return typeof value === "string" && /^\d{1,32}$/.test(value.trim());
};
/** Only order.id is HMAC-covered; merchant_order_id is unsigned metadata. */
export function extractPaymobOrderId(order) {
  if (!order || typeof order !== "object" || Array.isArray(order) || !isPaymobId(order.id)) return "";
  return String(order.id).trim();
}
export function validatePaymobTransaction(transaction, order) {
  if (!transaction || typeof transaction !== "object" || Array.isArray(transaction)) return false;
  if (!order || typeof order !== "object" || Array.isArray(order)) return false;
  if (!isPaymobId(transaction.id) || !extractPaymobOrderId(order)) return false;
  const rawCents = transaction.amount_cents;
  const cents = typeof rawCents === "number" ? rawCents
    : typeof rawCents === "string" && /^\d+$/.test(rawCents.trim()) ? Number(rawCents.trim())
    : Number.NaN;
  if (!Number.isSafeInteger(cents) || cents <= 0) return false;
  const currency = typeof transaction.currency === "string" ? transaction.currency.trim().toUpperCase() : "";
  return /^[A-Z]{3}$/.test(currency);
}
/** Only flags covered by Paymob's transaction HMAC are authoritative here. */
export function classifyPaymobTransaction(transaction) {
  if (!transaction || typeof transaction !== "object" || Array.isArray(transaction)) return "INVALID";
  const requiredFlags = ["pending","success","error_occured","is_auth","is_capture","is_standalone_payment","is_refunded","is_voided"];
  const flags = {};
  for (const key of requiredFlags) {
    flags[key] = parseBoolean(transaction[key]);
    if (flags[key] === null) return "INVALID";
  }
  if (flags.pending) return "PENDING";
  if (flags.is_refunded || flags.is_voided) return "REVERSAL_REQUIRES_RECONCILIATION";
  if (flags.error_occured || !flags.success) return "FAILED";
  if (flags.is_auth && !flags.is_capture) return "AUTHORIZED";
  if (flags.is_standalone_payment || flags.is_capture) return "SUCCEEDED";
  return "UNCONFIRMED";
}
export function extractPaymobHmac(requestUrl, payload, transaction) {
  try {
    const queryValue = new URL(requestUrl).searchParams.get("hmac");
    if (queryValue !== null) return queryValue;
  } catch { return ""; }
  for (const candidate of [payload?.hmac, transaction?.hmac]) {
    if (typeof candidate === "string") return candidate;
  }
  return "";
}
