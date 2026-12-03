import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const allowedOrigin = "https://mantiqatix.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && origin !== allowedOrigin) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403);
    return new Response("ok", { status: 200, headers: corsHeaders });
  }
  if (origin && origin !== allowedOrigin) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "AUTH_REQUIRED" }, 401);
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return json({ error: "AUTH_REQUIRED" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "SERVER_MISCONFIGURED" }, 500);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user || user.is_anonymous) return json({ error: "UNAUTHORIZED" }, 401);

  const contentLength = Number(req.headers.get("Content-Length") || 0);
  if (Number.isFinite(contentLength) && contentLength > 128_000) {
    return json({ error: "REQUEST_TOO_LARGE" }, 413);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return json({ error: "INVALID_JSON" }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "INVALID_BODY" }, 400);
  }

  const required = ["orderId", "businessId", "clientIdempotencyKey", "currency", "customerName", "customerPhone", "deliveryAddress", "items"];
  for (const key of required) {
    if (body[key] === undefined || body[key] === null) return json({ error: "MISSING_FIELD", field: key }, 400);
  }

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(String(body.orderId || ""))) return json({ error: "INVALID_ORDER_ID" }, 400);
  const businessId = String(body.businessId || "");
  if (!uuidPattern.test(businessId)) return json({ error: "INVALID_BUSINESS_ID" }, 400);
  const customerName = String(body.customerName || "").trim();
  const customerPhone = String(body.customerPhone || "").trim();
  const deliveryAddress = String(body.deliveryAddress || "").trim();
  const notes = body.notes == null ? null : String(body.notes).trim();
  if (customerName.length < 2 || customerName.length > 180) return json({ error: "INVALID_CUSTOMER_NAME" }, 400);
  if (customerPhone.length < 6 || customerPhone.length > 40) return json({ error: "INVALID_CUSTOMER_PHONE" }, 400);
  if (deliveryAddress.length < 4 || deliveryAddress.length > 600) return json({ error: "INVALID_DELIVERY_ADDRESS" }, 400);
  if (notes && notes.length > 1500) return json({ error: "NOTES_TOO_LONG" }, 400);
  const { data: business, error: businessError } = await admin
    .from("businesses")
    .select("id,tenant_id,status,settings")
    .eq("id", businessId)
    .maybeSingle();
  if (businessError) return json({ error: "BUSINESS_READ_FAILED" }, 500);
  if (!business || String(business.status || "").toUpperCase() !== "ACTIVE") {
    return json({ error: "BUSINESS_NOT_AVAILABLE" }, 409);
  }
  const tenantId = String(business.tenant_id || "");
  if (!tenantId) return json({ error: "BUSINESS_TENANT_MISSING" }, 409);
  const businessSettings = business.settings && typeof business.settings === "object" ? business.settings : {};
  const catalogSettings = businessSettings.bizcatalog && typeof businessSettings.bizcatalog === "object"
    ? businessSettings.bizcatalog : {};
  const operationalStatus = String(
    catalogSettings.operationalStatus || (catalogSettings.isFrozen === true ? "FROZEN" : "ACTIVE")
  ).toUpperCase();
  if (businessSettings.catalog_public_enabled !== true) {
    return json({ error: "PUBLIC_CATALOG_NOT_PUBLISHED" }, 409);
  }
  if (
    operationalStatus !== "ACTIVE" ||
    catalogSettings.isFrozen === true ||
    String(catalogSettings.paymentStatus || "").toLowerCase() === "frozen"
  ) {
    return json({ error: "BUSINESS_NOT_OPERATIONAL" }, 409);
  }
  if (!String(body.clientIdempotencyKey).trim() || String(body.clientIdempotencyKey).length > 200) return json({ error: "INVALID_IDEMPOTENCY_KEY" }, 400);
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) return json({ error: "INVALID_ITEMS" }, 400);
  if (!["EGP"].includes(String(body.currency).toUpperCase())) return json({ error: "UNSUPPORTED_CURRENCY" }, 400);

  const { data: targetMembership, error: targetMembershipError } = await admin
    .from("user_memberships")
    .select("id,role,status")
    .eq("user_id", user.id)
    .eq("tenant_id", tenantId)
    .eq("business_id", body.businessId)
    .eq("status", "ACTIVE")
    .limit(1)
    .maybeSingle();
  if (targetMembershipError) return json({ error: "MEMBERSHIP_READ_FAILED" }, 500);

  if (!targetMembership) {
    const { data: customerMembership, error: customerMembershipError } = await admin
      .from("user_memberships")
      .select("id,role,status")
      .eq("user_id", user.id)
      .eq("status", "ACTIVE")
      .eq("role", "CUSTOMER")
      .limit(1)
      .maybeSingle();
    if (customerMembershipError) return json({ error: "CUSTOMER_MEMBERSHIP_READ_FAILED" }, 500);
    if (!customerMembership) return json({ error: "FORBIDDEN" }, 403);
  }

  const normalizedItems = body.items.map((raw: any) => ({
    catalogItemId: String(raw?.catalogItemId ?? ""),
    quantity: Number(raw?.quantity),
    selectedOptionIds: Array.isArray(raw?.selectedOptionIds)
      ? raw.selectedOptionIds.slice(0, 20).map((x: unknown) => String(x))
      : Array.isArray(raw?.options)
        ? raw.options.slice(0, 20).map((x: any) => String(x?.id ?? x))
        : [],
  }));

  if (normalizedItems.some((x: any) =>
    !uuidPattern.test(x.catalogItemId) ||
    !Number.isInteger(x.quantity) ||
    x.quantity < 1 ||
    x.quantity > 1000 ||
    x.selectedOptionIds.some((id: string) => !uuidPattern.test(id))
  )) {
    return json({ error: "INVALID_ITEM_QUANTITY_OR_OPTION" }, 400);
  }
  if (normalizedItems.some((x: any) => x.selectedOptionIds.length > 0)) {
    return json({ error: "PUBLIC_ITEM_OPTIONS_NOT_PUBLISHED" }, 409);
  }

  const itemIds = [...new Set(normalizedItems.map((x: any) => x.catalogItemId))];
  const { data: catalogItems, error: itemError } = await admin
    .from("catalog_items")
    .select("id,business_id,branch_id,name_ar,name_en,tax_rate,status,metadata")
    .eq("tenant_id", tenantId)
    .eq("business_id", body.businessId)
    .in("id", itemIds)
    .eq("status", "ACTIVE");
  if (itemError) return json({ error: "CATALOG_READ_FAILED" }, 500);

  const branchId = body.branchId ? String(body.branchId) : "";
  if (!branchId || !uuidPattern.test(branchId)) return json({ error: "BRANCH_REQUIRED" }, 409);
  const { data: activeBranches, error: branchReadError } = await admin
    .from("branches")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("business_id", businessId)
    .eq("status", "ACTIVE")
    .limit(100);
  if (branchReadError) return json({ error: "BRANCH_READ_FAILED" }, 500);
  if (!(activeBranches ?? []).some((branch: any) => String(branch.id) === branchId)) {
    return json({ error: "BRANCH_NOT_AVAILABLE" }, 409);
  }
  const itemMap = new Map((catalogItems ?? [])
    .filter((x: any) =>
      (!branchId || !x.branch_id || String(x.branch_id) === branchId) &&
      x.metadata?.catalog_public?.is_available === true &&
      x.metadata?.catalog_public?.show_price === true
    )
    .map((x: any) => [String(x.id), x]));
  if (itemMap.size !== itemIds.length) {
    return json({ error: "CATALOG_ITEM_NOT_PUBLICLY_ORDERABLE" }, 409);
  }

  const nowIso = new Date().toISOString();
  const { data: priceRows, error: priceError } = await admin
    .from("catalog_item_prices")
    .select("catalog_item_id,branch_id,currency,unit_price,version,status,effective_from,effective_to")
    .eq("tenant_id", tenantId)
    .in("catalog_item_id", itemIds)
    .eq("status", "ACTIVE")
    .eq("currency", String(body.currency).toUpperCase())
    .lte("effective_from", nowIso)
    .or("effective_to.is.null,effective_to.gte." + nowIso);
  if (priceError) return json({ error: "PRICING_READ_FAILED" }, 500);

  const priceMap = new Map<string, any>();
  for (const row of priceRows ?? []) {
    if (branchId && row.branch_id && String(row.branch_id) !== branchId) continue;
    const key = String(row.catalog_item_id);
    const existing = priceMap.get(key);
    const score = (row.branch_id ? 1000000 : 0) + Number(row.version ?? 0);
    const oldScore = existing ? (existing.branch_id ? 1000000 : 0) + Number(existing.version ?? 0) : -1;
    if (score > oldScore) priceMap.set(key, row);
  }
  if (priceMap.size !== itemIds.length) return json({ error: "ACTIVE_PRICE_NOT_AVAILABLE" }, 409);

  const optionIds = [...new Set(normalizedItems.flatMap((x: any) => x.selectedOptionIds))];
  const optionMap = new Map<string, any>();
  if (optionIds.length) {
    const { data: options, error: optionsError } = await admin
      .from("catalog_item_options")
      .select("id,catalog_item_id,price_delta,status")
      .eq("tenant_id", tenantId)
      .in("id", optionIds)
      .eq("status", "ACTIVE");
    if (optionsError) return json({ error: "OPTION_READ_FAILED" }, 500);
    for (const option of options ?? []) optionMap.set(String(option.id), option);
    if (optionMap.size !== optionIds.length) return json({ error: "OPTION_NOT_AVAILABLE" }, 409);
  }

  let subtotal = 0;
  let tax = 0;
  const authoritativeItems = normalizedItems.map((item: any) => {
    const catalog = itemMap.get(item.catalogItemId);
    const price = priceMap.get(item.catalogItemId);
    const optionRows = item.selectedOptionIds.map((id: string) => optionMap.get(id)).filter(Boolean);
    if (optionRows.some((x: any) => String(x.catalog_item_id) !== item.catalogItemId)) throw new Error("OPTION_ITEM_MISMATCH");
    const optionDelta = optionRows.reduce((sum: number, x: any) => sum + Number(x.price_delta ?? 0), 0);
    const unitPrice = Number(price.unit_price) + optionDelta;
    if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error("INVALID_SERVER_PRICE");
    const lineSubtotal = unitPrice * item.quantity;
    const taxRate = Number(catalog.tax_rate ?? 0);
    const lineTax = lineSubtotal * (Number.isFinite(taxRate) && taxRate > 0 ? taxRate / 100 : 0);
    subtotal += lineSubtotal;
    tax += lineTax;
    return {
      catalogItemId: item.catalogItemId,
      quantity: item.quantity,
      selectedOptionIds: item.selectedOptionIds,
      unitPrice,
      lineSubtotal,
      taxRate,
      lineTax,
    };
  });

  if (!Number.isFinite(subtotal) || !Number.isFinite(tax)) return json({ error: "INVALID_SERVER_TOTAL" }, 500);
  const totalAmount = subtotal + tax;

  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!anonKey) return json({ error: "SERVER_AUTH_CONFIGURATION_MISSING" }, 500);
  const userClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await userClient.rpc("create_order_backend", {
    p_order_id: body.orderId,
    p_tenant_id: tenantId,
    p_business_id: body.businessId,
    p_branch_id: branchId,
    p_customer_id: user.id,
    p_client_idempotency_key: String(body.clientIdempotencyKey),
    p_subtotal: subtotal,
    p_discount: 0,
    p_tax: tax,
    p_delivery_fee: 0,
    p_total_amount: totalAmount,
    p_currency: String(body.currency).toUpperCase(),
    p_customer_name: customerName,
    p_customer_phone: customerPhone,
    p_delivery_address: deliveryAddress,
    p_items_json: authoritativeItems,
    p_notes: notes,
    p_metadata: {
      source: "MANTIQATIX_PRODUCTION_PUBLIC_CATALOG",
      checkout: "CASH_ON_DELIVERY",
      pricing_server_authoritative: true,
      pricing_authority: "catalog_v1",
      calculated_at: nowIso,
    },
  });

  if (error) return json({ error: error.message || "ORDER_CREATE_FAILED" }, 400);
  return json(data);
});
