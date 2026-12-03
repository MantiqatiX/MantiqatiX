export function classifyMantigoPaymentIntentState(ledger) {
  if (!ledger) return { action: "NOT_FOUND" };

  const status = String(ledger.payment_status || "").toUpperCase();
  const provider = ledger.provider == null ? null : String(ledger.provider).toUpperCase();
  const providerIntentId = String(ledger.provider_intent_id || "");
  const metadata = ledger.metadata && typeof ledger.metadata === "object" && !Array.isArray(ledger.metadata)
    ? ledger.metadata
    : {};
  const clientSecret = String(metadata.paymob_client_secret || "");
  const previousRequestId = String(metadata.paymob_intent_request_id || "");
  const previousState = String(metadata.paymob_intent_state || "");

  if (status === "PENDING" && provider === "PAYMOB" && providerIntentId && clientSecret) {
    return { action: "REUSE", providerIntentId, clientSecret };
  }

  if (
    status === "REQUIRED" &&
    (provider === null || provider === "PAYMOB") &&
    !providerIntentId &&
    !clientSecret &&
    !previousRequestId &&
    !previousState
  ) {
    return { action: "RESERVE" };
  }

  if (
    status === "PENDING" ||
    providerIntentId ||
    clientSecret ||
    previousRequestId ||
    previousState ||
    (status === "REQUIRED" && provider !== null && provider !== "PAYMOB")
  ) {
    return { action: "RECONCILIATION_REQUIRED" };
  }

  return { action: "REJECT" };
}
