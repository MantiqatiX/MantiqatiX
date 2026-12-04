import { extractPaymobOrderId } from "../../_shared/paymob-order-binding.mjs";

export function classifyMantigoPaymentIntentState(ledger) {
  if (!ledger) return { action: "NOT_FOUND" };

  const status = String(ledger.payment_status || "").toUpperCase();
  const provider = ledger.provider == null ? null : String(ledger.provider).toUpperCase();
  const providerIntentId = String(ledger.provider_intent_id || "");
  const metadata = ledger.metadata && typeof ledger.metadata === "object" && !Array.isArray(ledger.metadata)
    ? ledger.metadata
    : {};
  const clientSecret = String(metadata.paymob_client_secret || "");
  const providerOrderId = extractPaymobOrderId({ intention_order_id: metadata.paymob_intention_order_id });
  const previousRequestId = String(metadata.paymob_intent_request_id || "");
  const previousState = String(metadata.paymob_intent_state || "");

  if (status === "PENDING" && provider === "PAYMOB" && providerIntentId && clientSecret && providerOrderId) {
    return { action: "REUSE", providerIntentId, providerOrderId, clientSecret };
  }

  if (
    status === "REQUIRED" &&
    (provider === null || provider === "PAYMOB") &&
    !providerIntentId &&
    !clientSecret &&
    !providerOrderId &&
    !previousRequestId &&
    !previousState
  ) {
    return { action: "RESERVE" };
  }

  if (
    status === "PENDING" ||
    providerIntentId ||
    clientSecret ||
    providerOrderId ||
    previousRequestId ||
    previousState ||
    (status === "REQUIRED" && provider !== null && provider !== "PAYMOB")
  ) {
    return { action: "RECONCILIATION_REQUIRED" };
  }

  return { action: "REJECT" };
}
