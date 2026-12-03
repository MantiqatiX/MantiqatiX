const parseBoolean = (value) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return null;
};

/**
 * Classify an HMAC-verified Paymob transaction callback before any payment
 * intent, subscription, digital-page order, or financial ledger mutation.
 *
 * Paymob sends transaction callbacks after payment and after later actions
 * such as refund, void, or capture. A signed callback is authentic, but it is
 * not necessarily evidence that funds have been captured and remain settled.
 */
export function classifyPaymobTransaction(transaction) {
  if (!transaction || typeof transaction !== "object" || Array.isArray(transaction)) {
    return "INVALID";
  }

  const requiredFlags = [
    "pending",
    "success",
    "error_occured",
    "is_auth",
    "is_capture",
    "is_refunded",
    "is_voided",
  ];

  const flags = {};
  for (const key of requiredFlags) {
    flags[key] = parseBoolean(transaction[key]);
    if (flags[key] === null) return "INVALID";
  }

  // A pending provider action must never settle an order or subscription.
  if (flags.pending) return "PENDING";

  // Refund and void callbacks require an explicit compensating-ledger workflow.
  // Never reinterpret a signed refund/void notification as a new successful
  // payment, and never silently reverse balances in this webhook.
  if (flags.is_refunded || flags.is_voided) {
    return "REVERSAL_REQUIRES_RECONCILIATION";
  }

  if (flags.error_occured || !flags.success) return "FAILED";

  // Authorization without capture is not settlement. Wait for the capture
  // callback; successful standalone payments are allowed with is_auth=false.
  if (flags.is_auth && !flags.is_capture) return "AUTHORIZED";

  return "SUCCEEDED";
}

/**
 * Paymob transaction POST callbacks carry HMAC in the callback URL query.
 * Keep body fallbacks only for compatibility with existing internal fixtures.
 * An explicitly supplied query parameter always wins, including an empty value.
 */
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
