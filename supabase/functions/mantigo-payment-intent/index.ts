import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { classifyMantigoPaymentIntentState } from "./_shared/intent-disposition.mjs";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const PAYMOB_SECRET_KEY = Deno.env.get("PAYMOB_SECRET_KEY") ?? "";
const PAYMOB_PUBLIC_KEY = Deno.env.get("PAYMOB_PUBLIC_KEY") ?? "";
const PAYMOB_INTEGRATION_ID = Deno.env.get("PAYMOB_INTEGRATION_ID") ?? "";
const PAYMOB_CALLBACK_URL = Deno.env.get("PAYMOB_CALLBACK_URL") ?? `${SUPABASE_URL}/functions/v1/paymob-webhook`;

const CANONICAL_ORIGIN = "https://mantiqatix.github.io";
const allowedOrigins = new Set([
  CANONICAL_ORIGIN,
  "https://islamnagy2022-eng.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

const headersFor = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : CANONICAL_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
});
const json = (body: unknown, status = 200, id?: string, origin: string | null = null) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...headersFor(origin),
      "Content-Type": "application/json",
      ...(id ? { "X-Request-Id": id } : {}),
    },
  });

type LedgerMetadata = Record<string, unknown>;

async function markReconciliationRequired(
  admin: ReturnType<typeof createClient>,
  ledgerId: string,
  customerId: string,
  requestId: string,
  reservationMetadata: LedgerMetadata,
  reason: string,
  observedProviderIntentId = "",
  observedOrderId: unknown = null,
) {
  const nextMetadata = {
    ...reservationMetadata,
    paymob_intent_state: "RECONCILIATION_REQUIRED",
    paymob_intent_error_code: reason,
    ...(observedProviderIntentId ? { paymob_intent_observed_provider_id: observedProviderIntentId } : {}),
    ...(observedOrderId ? { paymob_intent_observed_order_id: observedOrderId } : {}),
    paymob_intent_last_updated_at: new Date().toISOString(),
  };
  try {
    const { data, error } = await admin.from("mantigo_financial_ledger").update({
      metadata: nextMetadata,
      updated_at: new Date().toISOString(),
    })
      .eq("id", ledgerId)
      .eq("customer_id", customerId)
      .eq("payment_status", "PENDING")
      .is("provider_intent_id", null)
      .contains("metadata", { paymob_intent_request_id: requestId })
      .select("id")
      .maybeSingle();

    if (error || !data) {
      console.error(JSON.stringify({
        requestId,
        stage: "mark_reconciliation_required",
        error: error?.message ?? "reservation_row_not_found",
      }));
    }
  } catch (error) {
    console.error(JSON.stringify({
      requestId,
      stage: "mark_reconciliation_required",
      error: String(error),
    }));
  }
}

Deno.serve(async (req) => {
  const requestId = crypto.randomUUID();
  const origin = req.headers.get("Origin");
  let admin: ReturnType<typeof createClient> | null = null;
  let reservationStarted = false;
  let reservedLedgerId = "";
  let reservedCustomerId = "";
  let reservationMetadata: LedgerMetadata = {};
  let observedProviderIntentId = "";
  let observedOrderId: unknown = null;

  try {
    if (req.method === "OPTIONS") {
      if (origin && !allowedOrigins.has(origin)) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403, requestId, origin);
      return new Response("ok", { status: 200, headers: headersFor(origin) });
    }
    if (origin && !allowedOrigins.has(origin)) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403, requestId, origin);
    if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405, requestId, origin);

    if (!SUPABASE_URL || !SERVICE_ROLE) return json({ error: "SERVER_MISCONFIGURED" }, 503, requestId, origin);
    if (!PAYMOB_SECRET_KEY || !PAYMOB_INTEGRATION_ID) {
      return json({ error: "ELECTRONIC_PAYMENT_GATEWAY_NOT_CONFIGURED" }, 503, requestId, origin);
    }
    const integrationId = Number(PAYMOB_INTEGRATION_ID);
    if (!Number.isSafeInteger(integrationId) || integrationId <= 0) {
      return json({ error: "ELECTRONIC_PAYMENT_GATEWAY_NOT_CONFIGURED" }, 503, requestId, origin);
    }

    admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return json({ error: "UNAUTHORIZED" }, 401, requestId, origin);
    const token = auth.slice(7);
    const { data: { user }, error: authError } = await admin.auth.getUser(token);
    if (authError || !user || user.is_anonymous) return json({ error: "UNAUTHORIZED" }, 401, requestId, origin);

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    const rideId = String(body?.rideId ?? "").trim();
    if (!rideId || rideId.length > 100) return json({ error: "RIDE_ID_REQUIRED" }, 400, requestId, origin);

    const { data: ledger, error: ledgerError } = await admin.from("mantigo_financial_ledger")
      .select("id,ride_id,customer_id,currency,gross_amount,payment_status,provider,provider_intent_id,metadata")
      .eq("ride_id", rideId)
      .eq("customer_id", user.id)
      .maybeSingle();

    if (ledgerError) {
      console.error(JSON.stringify({ requestId, stage: "load_ledger", error: ledgerError.message }));
      return json({ error: "FINANCIAL_RECORD_LOOKUP_FAILED" }, 500, requestId, origin);
    }
    if (!ledger) return json({ error: "FINANCIAL_RECORD_NOT_FOUND" }, 404, requestId, origin);

    const metadata = ledger.metadata && typeof ledger.metadata === "object" && !Array.isArray(ledger.metadata)
      ? ledger.metadata as LedgerMetadata
      : {};
    const disposition = classifyMantigoPaymentIntentState({ ...ledger, metadata });

    if (disposition.action === "REUSE") {
      const amount = Number(ledger.gross_amount);
      const currency = String(ledger.currency || "EGP").toUpperCase();
      const clientSecret = disposition.clientSecret;
      return json({
        id: ledger.id,
        provider: "PAYMOB",
        status: "PENDING",
        amount,
        currency,
        clientSecret,
        checkoutUrl: PAYMOB_PUBLIC_KEY
          ? `https://accept.paymob.com/unifiedcheckout/?publicKey=${encodeURIComponent(PAYMOB_PUBLIC_KEY)}&clientSecret=${encodeURIComponent(clientSecret)}`
          : null,
        requestId,
      }, 200, requestId, origin);
    }

    if (disposition.action === "RECONCILIATION_REQUIRED") {
      return json({
        error: "PAYMENT_INTENT_RECONCILIATION_REQUIRED",
        message: "A previous Paymob intention may exist. Do not retry until the payment attempt is reconciled.",
        requestId,
      }, 409, requestId, origin);
    }
    if (disposition.action !== "RESERVE") {
      return json({ error: "RIDE_NOT_PAYABLE", paymentStatus: ledger.payment_status }, 409, requestId, origin);
    }

    const amount = Number(ledger.gross_amount);
    const currency = String(ledger.currency || "EGP").toUpperCase();
    if (!Number.isFinite(amount) || amount <= 0) return json({ error: "INVALID_FARE" }, 409, requestId, origin);
    const amountCents = Math.round(amount * 100);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) return json({ error: "INVALID_FARE" }, 409, requestId, origin);

    const name = String(user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "Customer");
    const parts = name.trim().split(/\s+/);
    const firstName = parts[0] || "Customer";
    const lastName = parts.slice(1).join(" ") || "Customer";
    const phone = String(user.phone ?? user.user_metadata?.phone ?? "").trim();
    const email = String(user.email ?? "").trim();
    if (!phone || !email) return json({ error: "CUSTOMER_BILLING_CONTACT_REQUIRED" }, 422, requestId, origin);
    const city = String(user.user_metadata?.city ?? "NA").trim() || "NA";
    const state = String(user.user_metadata?.state ?? city).trim() || "NA";

    reservationMetadata = {
      ...metadata,
      paymob_intent_request_id: requestId,
      paymob_intent_requested_at: new Date().toISOString(),
      paymob_intent_state: "REQUESTED",
    };
    reservedLedgerId = String(ledger.id);
    reservedCustomerId = String(user.id);

    // Single-flight reservation: only one caller can move REQUIRED -> PENDING.
    // Unknown provider outcomes stay PENDING and require reconciliation; never auto-create a second intention.
    const { data: reservation, error: reservationError } = await admin.from("mantigo_financial_ledger").update({
      provider: "PAYMOB",
      payment_method: "CARD",
      payment_status: "PENDING",
      metadata: reservationMetadata,
      updated_at: new Date().toISOString(),
    })
      .eq("id", ledger.id)
      .eq("customer_id", user.id)
      .eq("payment_status", "REQUIRED")
      .is("provider_intent_id", null)
      .or("provider.is.null,provider.eq.PAYMOB")
      .select("id")
      .maybeSingle();

    if (reservationError) {
      console.error(JSON.stringify({ requestId, stage: "reserve_intent", error: reservationError.message }));
      return json({ error: "PAYMENT_INTENT_RESERVATION_FAILED" }, 500, requestId, origin);
    }
    if (!reservation) {
      return json({
        error: "PAYMENT_INTENT_ALREADY_RESERVED",
        message: "Another request reserved this payment attempt. Refresh the ride payment status before continuing.",
        requestId,
      }, 409, requestId, origin);
    }
    reservationStarted = true;

    let providerResponse: Response;
    try {
      providerResponse = await fetch("https://accept.paymob.com/v1/intention/", {
        method: "POST",
        headers: {
          "Authorization": `Token ${PAYMOB_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountCents,
          currency,
          payment_methods: [integrationId],
          items: [{ name: "MantiGO Ride", amount: amountCents, description: `MantiGO ride ${rideId}`, quantity: 1 }],
          billing_data: {
            apartment: "NA",
            first_name: firstName,
            last_name: lastName,
            street: "NA",
            building: "NA",
            phone_number: phone,
            city,
            country: "EG",
            email,
            floor: "NA",
            state,
          },
          special_reference: ledger.id,
          expiration: 3600,
          notification_url: PAYMOB_CALLBACK_URL,
        }),
      });
    } catch (error) {
      await markReconciliationRequired(admin, reservedLedgerId, reservedCustomerId, requestId, reservationMetadata, "PROVIDER_REQUEST_OUTCOME_UNKNOWN");
      console.error(JSON.stringify({ requestId, stage: "paymob_intention_transport", error: String(error) }));
      return json({ error: "PAYMENT_INTENT_RECONCILIATION_REQUIRED", requestId }, 502, requestId, origin);
    }

    const providerPayload = await providerResponse.json().catch(() => ({})) as Record<string, unknown>;
    const clientSecret = String(providerPayload.client_secret ?? "");
    const providerIntentId = String(providerPayload.id ?? "");
    observedProviderIntentId = providerIntentId;
    observedOrderId = providerPayload.intention_order_id ?? null;
    if (!providerResponse.ok || !clientSecret || !providerIntentId) {
      await markReconciliationRequired(
        admin,
        reservedLedgerId,
        reservedCustomerId,
        requestId,
        reservationMetadata,
        `PROVIDER_RESPONSE_${providerResponse.status}`,
        observedProviderIntentId,
        observedOrderId,
      );
      console.error(JSON.stringify({ requestId, stage: "paymob_intention", httpStatus: providerResponse.status }));
      return json({ error: "PAYMENT_INTENT_RECONCILIATION_REQUIRED", requestId }, 502, requestId, origin);
    }

    const nextMetadata = {
      ...reservationMetadata,
      paymob_client_secret: clientSecret,
      paymob_intention_order_id: providerPayload.intention_order_id ?? null,
      paymob_payment_methods: providerPayload.payment_methods ?? null,
      paymob_intent_state: "CREATED",
      paymob_intent_created_at: new Date().toISOString(),
    };
    const { data: completed, error: completionError } = await admin.from("mantigo_financial_ledger").update({
      provider_intent_id: providerIntentId,
      metadata: nextMetadata,
      updated_at: new Date().toISOString(),
    })
      .eq("id", ledger.id)
      .eq("customer_id", user.id)
      .eq("payment_status", "PENDING")
      .is("provider_intent_id", null)
      .contains("metadata", { paymob_intent_request_id: requestId })
      .select("id")
      .maybeSingle();

    if (completionError || !completed) {
      await markReconciliationRequired(
        admin,
        reservedLedgerId,
        reservedCustomerId,
        requestId,
        reservationMetadata,
        "PROVIDER_CREATED_BUT_LEDGER_PERSISTENCE_FAILED",
        observedProviderIntentId,
        observedOrderId,
      );
      console.error(JSON.stringify({
        requestId,
        stage: "persist_provider_intent",
        error: completionError?.message ?? "reservation_row_not_found",
      }));
      return json({ error: "PAYMENT_INTENT_RECONCILIATION_REQUIRED", requestId }, 502, requestId, origin);
    }

    reservationStarted = false;
    return json({
      id: ledger.id,
      provider: "PAYMOB",
      status: "PENDING",
      amount,
      currency,
      clientSecret,
      checkoutUrl: PAYMOB_PUBLIC_KEY
        ? `https://accept.paymob.com/unifiedcheckout/?publicKey=${encodeURIComponent(PAYMOB_PUBLIC_KEY)}&clientSecret=${encodeURIComponent(clientSecret)}`
        : null,
      requestId,
    }, 200, requestId, origin);
  } catch (error) {
    if (reservationStarted && admin && reservedLedgerId && reservedCustomerId) {
      await markReconciliationRequired(
        admin,
        reservedLedgerId,
        reservedCustomerId,
        requestId,
        reservationMetadata,
        "UNEXPECTED_ERROR_AFTER_RESERVATION",
        observedProviderIntentId,
        observedOrderId,
      );
      console.error(JSON.stringify({ requestId, stage: "after_reservation", error: String(error) }));
      return json({ error: "PAYMENT_INTENT_RECONCILIATION_REQUIRED", requestId }, 502, requestId, origin);
    }
    console.error(JSON.stringify({ requestId, error: String(error) }));
    return json({ error: "MANTIGO_PAYMENT_INTENT_FAILED" }, 500, requestId, origin);
  }
});
