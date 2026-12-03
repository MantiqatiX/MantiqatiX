import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { hasExactlyOneActiveDemoCustomerMembership, isPubliclyOrderableDemoItem } from "./guards.ts";

const allowedOrigins = new Set([
  "https://mantiqatix.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "https://mnti-demo.vercel.app",
]);
const isAllowedOrigin = (origin: string | null) =>
  origin === null ||
  allowedOrigins.has(origin) ||
  /^https:\/\/mnti-demo-[a-z0-9-]+-islamnagy2022-6503\.vercel\.app$/i.test(origin);
const headers = (origin: string | null) => ({
  ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
});
const reply = (body: unknown, status = 200, origin: string | null = null) =>
  new Response(JSON.stringify(body), { status, headers: headers(origin) });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && !isAllowedOrigin(origin)) return reply({ error: "ORIGIN_NOT_ALLOWED" }, 403, origin);
    return new Response("ok", { status: 200, headers: headers(origin) });
  }
  if (origin && !isAllowedOrigin(origin)) return reply({ error: "ORIGIN_NOT_ALLOWED" }, 403, origin);
  if (req.method !== "POST") return reply({ error: "METHOD_NOT_ALLOWED" }, 405, origin);

  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return reply({ error: "AUTH_REQUIRED" }, 401, origin);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRoleKey) return reply({ error: "SERVER_MISCONFIGURED" }, 500, origin);
  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user }, error: authError } = await admin.auth.getUser(auth.slice(7).trim());
  if (authError || !user || user.is_anonymous) return reply({ error: "UNAUTHORIZED" }, 401, origin);

  const { data: customerMemberships, error: membershipError } = await admin.from("user_memberships")
    .select("id,user_id,tenant_id,business_id,branch_id,role,status")
    .eq("user_id", user.id)
    .eq("tenant_id", "MNTY-PLATFORM")
    .eq("status", "ACTIVE")
    .eq("role", "CUSTOMER")
    .limit(2);
  if (membershipError) return reply({ error: "CUSTOMER_MEMBERSHIP_LOOKUP_FAILED" }, 500);
  if (!hasExactlyOneActiveDemoCustomerMembership(customerMemberships, user.id, "MNTY-PLATFORM")) {
    return reply({ error: "CUSTOMER_MEMBERSHIP_REQUIRED" }, 403, origin);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply({ error: "INVALID_BODY" }, 400, origin);
    body = parsed as Record<string, unknown>;
  } catch {
    return reply({ error: "INVALID_JSON" }, 400, origin);
  }

  const businessId = String(body.businessId || "");
  const branchId = String(body.branchId || "");
  const customerName = typeof body.customerName === "string" ? body.customerName.trim() : "";
  const customerPhone = typeof body.customerPhone === "string" ? body.customerPhone.trim() : "";
  const deliveryAddress = typeof body.deliveryAddress === "string" ? body.deliveryAddress.trim() : "";
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  const items = body.items;
  const idempotencyKey = typeof body.clientIdempotencyKey === "string" ? body.clientIdempotencyKey.trim() : "";

  if (!businessId || !branchId || !customerName || customerName.length > 200) return reply({ error: "INVALID_ORDER_DETAILS" }, 400, origin);
  if (customerPhone.length > 32 || deliveryAddress.length > 500 || notes.length > 2000) return reply({ error: "ORDER_FIELD_TOO_LONG" }, 400, origin);
  if (idempotencyKey.length < 8 || idempotencyKey.length > 200) return reply({ error: "INVALID_IDEMPOTENCY_KEY" }, 400, origin);
  if (!Array.isArray(items) || items.length < 1 || items.length > 100) return reply({ error: "INVALID_ITEMS" }, 400, origin);

  const normalizedItems = items.map((raw: any) => ({
    catalogItemId: String(raw?.catalogItemId ?? ""),
    quantity: Number(raw?.quantity),
    selectedOptionIds: Array.isArray(raw?.selectedOptionIds) ? raw.selectedOptionIds.map((x: unknown) => String(x)) : [],
  }));
  if (normalizedItems.some((x: any) => !x.catalogItemId || !Number.isInteger(x.quantity) || x.quantity < 1 || x.quantity > 1000)) {
    return reply({ error: "INVALID_ITEM_QUANTITY" }, 400, origin);
  }
  if (normalizedItems.some((x: any) => x.selectedOptionIds.length > 20 || new Set(x.selectedOptionIds).size !== x.selectedOptionIds.length)) {
    return reply({ error: "INVALID_ITEM_OPTIONS" }, 400, origin);
  }

  // Enforce DEMO scope at the Edge boundary too; the shared order RPC is not DEMO-specific.
  const { data: business, error: businessError } = await admin.from("businesses")
    .select("id,tenant_id,status,settings")
    .eq("id", businessId).eq("tenant_id", "MNTY-PLATFORM").eq("status", "ACTIVE")
    .maybeSingle();
  if (businessError) return reply({ error: "DEMO_BUSINESS_LOOKUP_FAILED" }, 500, origin);
  const sector = String(business?.settings?.sector_code || "").toUpperCase();
  if (!business || business.settings?.environment !== "DEMO" || !["FOOD", "PHARMACY", "STORE"].includes(sector)) {
    return reply({ error: "DEMO_BUSINESS_SCOPE_REQUIRED" }, 403, origin);
  }
  // The order endpoint must not bypass the explicit publication consent required
  // by demo-public-catalog and the general public catalog endpoints.
  if (business.settings?.catalog_public_enabled !== true) {
    return reply({ error: "CATALOG_NOT_PUBLISHED" }, 404, origin);
  }

  const { data: branch, error: branchError } = await admin.from("branches")
    .select("id,tenant_id,business_id,status,settings")
    .eq("id", branchId).eq("tenant_id", "MNTY-PLATFORM")
    .eq("business_id", businessId).eq("status", "ACTIVE")
    .maybeSingle();
  if (branchError) return reply({ error: "DEMO_BRANCH_LOOKUP_FAILED" }, 500, origin);
  if (!branch || branch.settings?.environment !== "DEMO") {
    return reply({ error: "DEMO_BRANCH_SCOPE_REQUIRED" }, 403, origin);
  }

  const { data: providers, error: providerError } = await admin.from("marketing_provider_profiles")
    .select("id,settings").eq("business_id", businessId).eq("status", "ACTIVE").limit(20);
  if (providerError) return reply({ error: "DEMO_PROVIDER_LOOKUP_FAILED" }, 500, origin);
  const demoProvider = (providers || []).some((provider: any) =>
    provider.settings?.environment === "DEMO" &&
    String(provider.settings?.sector_code || "").toUpperCase() === sector);
  if (!demoProvider) return reply({ error: "DEMO_PROVIDER_SCOPE_REQUIRED" }, 403, origin);

  const itemIds = Array.from(new Set(normalizedItems.map((item: any) => item.catalogItemId)));
  if (itemIds.some(id => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))) {
    return reply({ error: "INVALID_CATALOG_ITEM_ID" }, 400, origin);
  }
  const { data: catalogItems, error: catalogError } = await admin.from("catalog_items")
    .select("id,tenant_id,business_id,branch_id,status,metadata")
    .in("id", itemIds).eq("tenant_id", "MNTY-PLATFORM")
    .eq("business_id", businessId).eq("status", "ACTIVE");
  if (catalogError) return reply({ error: "DEMO_CATALOG_LOOKUP_FAILED" }, 500, origin);
  const orderScope = { tenantId: "MNTY-PLATFORM", businessId, branchId };
  const validItemIds = new Set((catalogItems || [])
    .filter((item: any) => isPubliclyOrderableDemoItem(item, orderScope))
    .map((item: any) => item.id));
  if (itemIds.some(id => !validItemIds.has(id))) {
    return reply({ error: "DEMO_CATALOG_ITEM_NOT_PUBLICLY_ORDERABLE" }, 403, origin);
  }

  const { data: result, error } = await admin.rpc("create_order_backend", {
    p_order_id: crypto.randomUUID(),
    p_tenant_id: "MNTY-PLATFORM",
    p_business_id: businessId,
    p_branch_id: branchId,
    p_customer_id: user.id,
    p_client_idempotency_key: idempotencyKey,
    p_subtotal: 0,
    p_discount: 0,
    p_tax: 0,
    p_delivery_fee: 0,
    p_total_amount: 0,
    p_currency: "EGP",
    p_customer_name: customerName,
    p_customer_phone: customerPhone,
    p_delivery_address: deliveryAddress,
    p_items_json: normalizedItems,
    p_notes: notes || null,
    p_metadata: { source: "MANTIQATIX_DEMO", environment: "DEMO", payments_enabled: false, synthetic_only: true },
  });
  if (error) {
    // Database/RPC messages may contain internal object names or identifiers.
    // Keep diagnostics server-side and return a stable client-safe error code.
    console.error("demo order creation failed", { code: error.code || "RPC_FAILED" });
    return reply({ error: "DEMO_ORDER_CREATION_FAILED" }, 400, origin);
  }
  return reply({ ok: true, order: result, payment: { mode: "DEMO_ONLY", collected: false } }, 200, origin);
});