import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0"
import {
  canConfirmCashPayment,
  canCreateCustomerOrder,
  canCreatePaymentIntent,
  canReadOperationalOrder,
  canReadPaymentIntent,
  canReadScopedCatalog,
  isTrustedPlatformAdmin,
} from "./authorization.mjs"

const CANONICAL_ORIGIN = "https://mantiqatix.github.io"
const allowedOrigins = new Set([
  CANONICAL_ORIGIN,
  "http://localhost:3000",
  "http://localhost:5173",
])

serve(async (req) => {
  const origin = req.headers.get("Origin")
  const corsHeaders = {
    "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : CANONICAL_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
  }
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) {
      return new Response(JSON.stringify({ error: "origin_not_allowed" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } })
    }
    return new Response("ok", { status: 200, headers: corsHeaders })
  }
  if (origin && !allowedOrigins.has(origin)) {
    return new Response(JSON.stringify({ error: "origin_not_allowed" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } })
  }
  const requestId = req.headers.get("x-request-id")?.trim() || crypto.randomUUID()
  const url = new URL(req.url)
  const path = url.pathname
  const json = (body: unknown, status = 200, extra: Record<string,string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store", "X-Request-Id": requestId, ...extra } })

  if (path === "/api/health" || path === "/health") return json({ status: "ok", requestId })

  const authHeader = req.headers.get("Authorization")
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401)
  const token = authHeader.slice(7)

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? ""
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  const supabaseAdmin = createClient(
    supabaseUrl,
    serviceRoleKey,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? ""
  if (!supabaseUrl || !serviceRoleKey || !publicKey) return json({ error: "Server configuration error" }, 500)
  const supabaseUser = createClient(
    supabaseUrl,
    publicKey,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authHeader } },
    },
  )

  const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token)
  if (authError || !user || user.is_anonymous) return json({ error: "Unauthorized" }, 401)

  // A root administrator must be present in private.platform_admins.
  // This registry-only RPC returns a boolean and directly checks private.platform_admins.
  // Do NOT use mnty_can_platform_admin(): it delegates to the broad tenant permission engine.
  // The matching migration must be applied before this candidate is deployed.
  const getRegisteredPlatformAdmin = async (): Promise<boolean> => {
    const { data, error } = await supabaseUser.rpc("mnty_is_registered_platform_admin")
    if (error) {
      console.warn(`[${requestId}] platform registry check denied`, error.code || "RPC_ERROR")
      return false
    }
    return isTrustedPlatformAdmin(data, null)
  }

  const getOrderAccessContext = async (order: Record<string, any>) => {
    const { data: memberships, error } = await supabaseAdmin.from("user_memberships")
      .select("user_id,tenant_id,business_id,branch_id,role,permissions,status")
      .eq("user_id", user.id)
      .eq("tenant_id", String(order.tenant_id))
      .eq("status", "ACTIVE")
      .limit(100)
    if (error) return { error }
    const isPlatformAdmin = await getRegisteredPlatformAdmin()
    return { memberships: (memberships ?? []) as any[], isPlatformAdmin }
  }

  if (req.method === "GET" && path === "/api/v1/brand") {
    const { data: brand, error } = await supabaseAdmin.from("platform_brand_identity")
      .select("brand_key,brand_name_en,brand_name_ar,tagline_ar,primary_colors,typography,logo_usage,icon_sizes,version,status,logo_asset_ref,app_icon_asset_ref")
      .eq("brand_key", "MANTIQATIX").eq("status", "ACTIVE").single()
    if (error || !brand) { console.error(`[${requestId}] brand read failed`); return json({ error: "Brand identity not found", requestId }, 404) }
    return new Response(JSON.stringify(brand), { headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } })
  }

  if (path === "/api/v1/me") {
    const { data, error } = await supabaseAdmin.from("user_memberships")
      .select("id,tenant_id,organization_id,business_id,branch_id,role,permissions,status")
      .eq("user_id", user.id).eq("status", "ACTIVE")
    if (error) { console.error(`[${requestId}] memberships read failed`, error); return json({ error: "Failed to load memberships", requestId }, 500) }
    return json({ id: user.id, memberships: data ?? [] })
  }

  if (req.method === "GET" && path === "/api/v1/catalog") {
    const requestedTenantId = url.searchParams.get("tenantId");
    const businessId = url.searchParams.get("businessId");
    const branchId = url.searchParams.get("branchId");
    const parsedLimit = Number(url.searchParams.get("limit") ?? "100");
    const limit = Math.min(Math.max(Number.isFinite(parsedLimit) ? parsedLimit : 100, 1), 100);
    if (!businessId) return json({ error: "businessId is required" }, 400);

    const { data: business, error: businessError } = await supabaseAdmin.from("businesses")
      .select("id,tenant_id,status").eq("id", businessId).single();
    if (businessError || !business || String(business.status ?? "").toUpperCase() !== "ACTIVE")
      return json({ error: "Business not available" }, 404);
    const tenantId = String(business.tenant_id);
    if (requestedTenantId && requestedTenantId !== tenantId) return json({ error: "Business tenant mismatch" }, 403);

    const { data: memberships, error: membershipError } = await supabaseAdmin.from("user_memberships")
      .select("user_id,tenant_id,business_id,branch_id,role,permissions,status")
      .eq("user_id", user.id).eq("tenant_id", tenantId).eq("status", "ACTIVE").limit(100);
    if (membershipError) return json({ error: "Failed to verify catalog access" }, 500);
    const isPlatformAdmin = await getRegisteredPlatformAdmin();
    if (!canReadScopedCatalog({
      userId: user.id,
      business,
      branchId: branchId || null,
      memberships: memberships ?? [],
      isPlatformAdmin,
    })) return json({ error: "Forbidden: business and branch membership required" }, 403);

    if (branchId) {
      const { data: branch, error: branchError } = await supabaseAdmin.from("branches")
        .select("id").eq("id", branchId).eq("tenant_id", tenantId)
        .eq("business_id", businessId).eq("status", "ACTIVE").maybeSingle();
      if (branchError || !branch) return json({ error: "Branch not available" }, 404);
    }

    const { data: provider } = await supabaseAdmin.from("marketing_provider_profiles")
      .select("id").eq("business_id", businessId).eq("status", "ACTIVE").limit(1).maybeSingle();
    if (!provider) return json({ error: "Provider not available" }, 404);

    const { data: branches, error: branchesError } = await supabaseAdmin.from("branches")
      .select("id,business_id,name,code,status,address,phone")
      .eq("business_id", businessId).eq("status", "ACTIVE")
      .order("name", { ascending: true }).limit(100);
    if (branchesError) return json({ error: "Failed to load branches" }, 500);
    const visibleBranches = branchId
      ? (branches ?? []).filter((branch: any) => String(branch.id) === branchId)
      : (branches ?? []);

    let itemQuery = supabaseAdmin.from("catalog_items")
      .select("id,tenant_id,business_id,branch_id,legacy_ref,item_type,name_ar,name_en,description,sku,status,tax_rate,metadata")
      .eq("tenant_id", tenantId).eq("business_id", businessId).eq("status", "ACTIVE")
      .order("name_ar", { ascending: true }).limit(limit);
    if (branchId) itemQuery = itemQuery.or(`branch_id.is.null,branch_id.eq.${branchId}`);
    const { data: items, error: itemError } = await itemQuery;
    if (itemError) return json({ error: "Failed to load catalog" }, 500);

    const ids = (items ?? []).map((x: any) => x.id);
    if (!ids.length) return json({ tenantId, businessId, branchId: branchId ?? null, items: [], prices: [], options: [] });

    const nowIso = new Date().toISOString();
    let priceQuery = supabaseAdmin.from("catalog_item_prices")
      .select("id,catalog_item_id,branch_id,currency,unit_price,version,status,effective_from,effective_to")
      .eq("tenant_id", tenantId).in("catalog_item_id", ids).eq("status", "ACTIVE")
      .lte("effective_from", nowIso).or(`effective_to.is.null,effective_to.gte.${nowIso}`)
      .order("version", { ascending: false });
    // A branch storefront must not receive branch-specific prices from sibling branches.
    if (branchId) priceQuery = priceQuery.or(`branch_id.is.null,branch_id.eq.${branchId}`);

    const [pricesRes, optionsRes] = await Promise.all([
      priceQuery,
      supabaseAdmin.from("catalog_item_options")
        .select("id,catalog_item_id,name_ar,name_en,price_delta,status,metadata")
        .eq("tenant_id", tenantId).in("catalog_item_id", ids).eq("status", "ACTIVE")
        .order("name_ar", { ascending: true })
    ]);
    if (pricesRes.error || optionsRes.error) return json({ error: "Failed to load catalog pricing" }, 500);

    return json({
      tenantId, businessId, branchId: branchId ?? null,
      pricingAuthority: "catalog_v1",
      branches: visibleBranches,
      items: items ?? [],
      prices: pricesRes.data ?? [],
      options: optionsRes.data ?? []
    });
  }

  if (req.method === "POST" && path === "/api/v1/orders") {
    const body = await req.json().catch(() => null)
    if (!body || typeof body !== "object") return json({ error: "Invalid JSON body" }, 400)
    const required = ["orderId","tenantId","businessId","branchId","clientIdempotencyKey","items"]
    if (required.some((k) => body[k] == null || body[k] === "")) return json({ error: "Missing required order fields" }, 400)
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) return json({ error: "Invalid items" }, 400)
    if (String(body.clientIdempotencyKey).length > 200) return json({ error: "Invalid idempotency key" }, 400)

    const { data: business, error: businessError } = await supabaseAdmin.from("businesses")
      .select("id,tenant_id,status").eq("id", String(body.businessId)).single()
    if (businessError || !business || String(business.status ?? "").toUpperCase() !== "ACTIVE")
      return json({ error: "Business not available" }, 404)
    const tenantId = String(business.tenant_id)
    if (String(body.tenantId) !== tenantId) return json({ error: "Business tenant mismatch" }, 403)

    const { data: memberships, error: membershipError } = await supabaseAdmin.from("user_memberships")
      .select("user_id,tenant_id,business_id,branch_id,role,permissions,status")
      .eq("user_id", user.id).eq("status", "ACTIVE").limit(100)
    if (membershipError) return json({ error: "Failed to verify order access" }, 500)
    if (!canCreateCustomerOrder({
      userId: user.id,
      business,
      branchId: String(body.branchId),
      memberships: memberships ?? [],
    })) return json({ error: "Forbidden: customer membership or matching business/branch permission required" }, 403)

    const { data: branch, error: branchError } = await supabaseAdmin.from("branches")
      .select("id").eq("id", String(body.branchId)).eq("tenant_id", tenantId)
      .eq("business_id", String(body.businessId)).eq("status", "ACTIVE").maybeSingle()
    if (branchError || !branch) return json({ error: "Branch not available" }, 404)

    const { data: provider } = await supabaseAdmin.from("marketing_provider_profiles")
      .select("id").eq("business_id", String(body.businessId)).eq("status", "ACTIVE").limit(1).maybeSingle()
    if (!provider) return json({ error: "Provider not available" }, 404)

    const { data, error } = await supabaseUser.rpc("create_order_backend", {
      p_order_id: String(body.orderId),
      p_tenant_id: String(body.tenantId),
      p_business_id: String(body.businessId),
      p_branch_id: body.branchId == null ? null : String(body.branchId),
      p_customer_id: user.id,
      p_client_idempotency_key: String(body.clientIdempotencyKey),
      p_subtotal: 0,
      p_discount: 0,
      p_tax: 0,
      p_delivery_fee: 0,
      p_total_amount: 0,
      p_currency: String(body.currency || "EGP"),
      p_customer_name: String(body.customerName || ""),
      p_customer_phone: String(body.customerPhone || ""),
      p_delivery_address: String(body.deliveryAddress || ""),
      p_items_json: body.items,
      p_notes: body.notes == null ? null : String(body.notes),
      p_metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : {},
    })
    if (error) return json({ error: error.message }, 400)
    return json(data, 201)
  }

  const orderMatch = path.match(/^\/api\/v1\/orders\/([^/]+)$/)
  if (req.method === "GET" && orderMatch) {
    const { data: order, error } = await supabaseAdmin.from("orders").select("*").eq("id", orderMatch[1]).single()
    if (error || !order) return json({ error: "Order not found" }, 404)
    const access = await getOrderAccessContext(order)
    if (access.error) return json({ error: "Failed to verify order access" }, 500)
    if (!canReadOperationalOrder({
      userId: user.id,
      order,
      memberships: access.memberships,
      isPlatformAdmin: access.isPlatformAdmin,
    })) return json({ error: "Forbidden" }, 403)
    return json(order)
  }

  if (req.method === "POST" && path === "/api/v1/payments/intents") {
    const body = await req.json().catch(() => null)
    if (!body) return json({ error: "Invalid JSON body" }, 400)
    const { orderId, provider, idempotencyKey } = body
    if (provider !== "CASH_ON_DELIVERY") return json({ error: "Only CASH_ON_DELIVERY is enabled in production" }, 400)
    if (!orderId || !idempotencyKey || String(idempotencyKey).length > 200) return json({ error: "orderId and idempotencyKey are required" }, 400)

    const { data: order, error: orderError } = await supabaseAdmin.from("orders")
      .select("id,tenant_id,business_id,branch_id,total,currency,customer_id").eq("id", orderId).single()
    if (orderError || !order) return json({ error: "Order not found" }, 404)

    const access = await getOrderAccessContext(order)
    if (access.error) return json({ error: "Failed to verify payment access" }, 500)
    if (!canCreatePaymentIntent({
      userId: user.id,
      order,
      memberships: access.memberships,
      isPlatformAdmin: access.isPlatformAdmin,
    })) return json({ error: "Forbidden" }, 403)

    const { data: configuredMethod } = await supabaseAdmin.from("tenant_payment_methods").select("id")
      .eq("tenant_id", order.tenant_id).eq("payment_method", "CASH_ON_DELIVERY")
      .eq("provider", "CASH_ON_DELIVERY").eq("is_enabled", true).limit(1).maybeSingle()
    if (!configuredMethod) return json({ error: "Cash payment is not enabled for this tenant" }, 409)

    const { data: created, error: createError } = await supabaseUser.rpc("create_payment_intent_backend", {
      p_tenant_id: order.tenant_id,
      p_order_id: order.id,
      p_amount: order.total,
      p_currency: order.currency,
      p_provider: "CASH_ON_DELIVERY",
      p_payment_method: "CASH_ON_DELIVERY",
      p_idempotency_key: String(idempotencyKey),
    })
    if (createError || !created?.id) {
      const message = createError?.message ?? ""
      const code = message.match(/(IDEMPOTENCY_CONFLICT|PAYMENT_METHOD_NOT_ENABLED|ORDER_NOT_PAYABLE|TENANT_ACCESS_DENIED|ORDER_ACCESS_DENIED|UNAUTHENTICATED)/)?.[1] ?? "PAYMENT_INTENT_CREATE_FAILED"
      const status = code === "TENANT_ACCESS_DENIED" || code === "ORDER_ACCESS_DENIED" ? 403
        : code === "UNAUTHENTICATED" ? 401
        : code === "IDEMPOTENCY_CONFLICT" || code === "PAYMENT_METHOD_NOT_ENABLED" || code === "ORDER_NOT_PAYABLE" ? 409
        : 400
      return json({ error: code }, status)
    }
    const { data: intent, error: intentError } = await supabaseAdmin.from("payment_intents")
      .select("*").eq("id", created.id).single()
    if (intentError || !intent) return json({ error: "Payment intent created but could not be loaded" }, 500)
    return json({ ...intent, idempotent: created.idempotent === true })
  }

  const paymentIntentMatch = path.match(/^\/api\/v1\/payments\/intents\/([^/]+)$/)
  if (req.method === "GET" && paymentIntentMatch) {
    const { data: intent, error } = await supabaseAdmin.from("payment_intents").select("*").eq("id", paymentIntentMatch[1]).single()
    if (error || !intent) return json({ error: "Intent not found" }, 404)
    const { data: linkedOrder, error: linkedOrderError } = await supabaseAdmin.from("orders")
      .select("id,tenant_id,business_id,branch_id,customer_id")
      .eq("id", intent.order_id).eq("tenant_id", intent.tenant_id).maybeSingle()
    if (linkedOrderError || !linkedOrder) return json({ error: "Linked order not found" }, 404)
    const access = await getOrderAccessContext(linkedOrder)
    if (access.error) return json({ error: "Failed to verify payment access" }, 500)
    if (!canReadPaymentIntent({
      userId: user.id,
      order: linkedOrder,
      memberships: access.memberships,
      isPlatformAdmin: access.isPlatformAdmin,
    })) return json({ error: "Forbidden" }, 403)
    return json(intent)
  }

  const cashConfirmMatch = path.match(/^\/api\/v1\/payments\/([^/]+)\/cash\/confirm$/)
  if (req.method === "POST" && cashConfirmMatch) {
    const intentId = cashConfirmMatch[1]
    const { data: intent, error: intentError } = await supabaseAdmin.from("payment_intents")
      .select("tenant_id,order_id").eq("id", intentId).single()
    if (intentError || !intent) return json({ error: "Payment intent not found" }, 404)

    const { data: linkedOrder, error: linkedOrderError } = await supabaseAdmin.from("orders")
      .select("id,tenant_id,business_id,branch_id,customer_id")
      .eq("id", intent.order_id).eq("tenant_id", intent.tenant_id).maybeSingle()
    if (linkedOrderError || !linkedOrder) return json({ error: "Linked order not found" }, 404)

    const access = await getOrderAccessContext(linkedOrder)
    if (access.error) return json({ error: "Failed to verify cash confirmation access" }, 500)
    if (!canConfirmCashPayment({
      userId: user.id,
      order: linkedOrder,
      memberships: access.memberships,
      isPlatformAdmin: access.isPlatformAdmin,
    })) return json({ error: "Forbidden: insufficient business/branch payment permission" }, 403)

    const { data, error } = await supabaseAdmin.rpc("confirm_cash_payment", {
      p_payment_intent_id: intentId,
      p_user_id: user.id,
    })
    if (error) return json({ error: error.message }, 400)
    return json(data)
  }

  return json({ error: "Not Found" }, 404)
})