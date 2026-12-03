export function classifyMantigoPaymentIntentState(ledger) {
  if (!ledger) return { action: "NOT_FOUND" };

  const status = String(ledger.payment_status || "").toUpperCase();
  const provider = String(ledger.provider || "").toUpperCase();
  const providerIntentId = String(ledger.provider_intent_id || "");
  const metadata = ledger.metadata && typeof ledger.metadata === "object" && !Array.isArray(ledger.metadata)
    ? ledger.metadata
    : {};
  const clientSecret = String(metadata.paymob_client_secret || "");

  if (status === "PENDING" && provider === "PAYMOB" && providerIntentId && clientSecret) {
    return { action: "REUSE", providerIntentId, clientSecret };
  }

  if (
    status === "REQUIRED" &&
    (provider === "" || provider === "PAYMOB") &&
    !providerIntentId &&
    !clientSecret
  ) {
    return { action: "RESERVE" };
  }

  if (
    status === "PENDING" ||
    providerIntentId ||
    clientSecret ||
    (status === "REQUIRED" && provider !== "" && provider !== "PAYMOB")
  ) {
    return { action: "RECONCILIATION_REQUIRED" };
  }

  return { action: "REJECT" };
}
