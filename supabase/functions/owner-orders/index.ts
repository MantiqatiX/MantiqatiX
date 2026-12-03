import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://mantiqatix.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const corsHeaders = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
});
const reply = (origin: string | null, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });

const READ_ROLES = new Set([
  "OWNER", "BUSINESS_OWNER", "ADMIN", "MANAGER", "BRANCH_MANAGER",
  "STAFF", "EMPLOYEE", "FINANCE", "ACCOUNTANT", "FINANCE_MANAGER",
  "PROVIDER_OWNER", "PROVIDER_ADMIN",
]);
const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const asRecord = (value: unknown): Record<string, any> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, any> : {};

function hasOrderReadPermission(membership: Record<string, any>): boolean {
  const permissions = asRecord(membership.permissions);
  const modules = asRecord(permissions.modules);
  const orders = modules.ORDERS;
  if (permissions.account_restricted === true ||
      permissions.orders === false ||
      permissions.orders_read === false ||
      permissions.order_management === false ||
      permissions.orders_read_only === true ||
      orders === false ||
      asRecord(orders).read === false) return false;
  if (Array.isArray(orders) &&
      !orders.some((action) => ["read", "view", "manage", "update"].includes(String(action).toLowerCase()))) {
    return false;
  }
  return true;
}

function safeItems(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 100).map((raw) => {
    const item = asRecord(raw);
    const numeric = (key: string) => {
      const n = Number(item[key] ?? 0);
      return Number.isFinite(n) ? n : 0;
    };
    return {
      catalogItemId: String(item.catalog_item_id || ""),
      name: String(item.name_ar || item.name || "صنف"),
      quantity: numeric("quantity"),
      unitPrice: numeric("unit_price"),
      optionTotal: numeric("option_total"),
      lineSubtotal: numeric("line_subtotal"),
      lineTax: numeric("line_tax"),
    };
  }).filter((item) => item.quantity > 0);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && !allowedOrigins.has(origin)) return reply(origin, { error: "ORIGIN_NOT_ALLOWED" }, 403);
    return new Response("ok", { status: 200, headers: corsHeaders(origin) });
  }
  if (origin && !allowedOrigins.has(origin)) return reply(origin, { error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method !== "POST") return reply(origin, { error: "METHOD_NOT_ALLOWED" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return reply(origin, { error: "AUTH_REQUIRED" }, 401);
  const token = authorization.slice(7).trim();
  if (!token) return reply(origin, { error: "AUTH_REQUIRED" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !serviceRoleKey || !anonKey) return reply(origin, { error: "SERVER_MISCONFIGURED" }, 500);

  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user || user.is_anonymous) return reply(origin, { error: "UNAUTHORIZED" }, 401);

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply(origin, { error: "INVALID_BODY" }, 400);
    body = parsed as Record<string, unknown>;
  } catch {
    return reply(origin, { error: "INVALID_JSON" }, 400);
  }

  const tenantId = String(body.tenantId || "").trim();
  const businessId = String(body.businessId || "").trim();
  const branchId = String(body.branchId || "").trim();
  const requestedLimit = Number(body.limit ?? 50);
  const limit = Number.isInteger(requestedLimit) ? Math.min(100, Math.max(1, requestedLimit)) : 50;
  if (!tenantId || tenantId.length > 160 || !isUuid(businessId) || !branchId || branchId.length > 160) {
    return reply(origin, { error: "INVALID_ORDER_SCOPE" }, 400);
  }

  const userClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: platformResult, error: platformError } = await userClient.rpc("mnty_can_platform_admin");
  if (platformError) return reply(origin, { error: "PLATFORM_SCOPE_CHECK_FAILED" }, 500);
  const isPlatformAdmin = platformResult === true;

  const { data: memberships, error: membershipError } = await admin
    .from("user_memberships")
    .select("id,tenant_id,business_id,branch_id,role,status,permissions")
    .eq("user_id", user.id)
    .eq("tenant_id", tenantId)
    .eq("status", "ACTIVE")
    .limit(250);
  if (membershipError) return reply(origin, { error: "MEMBERSHIP_LOOKUP_FAILED" }, 500);

  const eligibleMembership = (memberships || []).find((raw: any) => {
    const membership = asRecord(raw);
    const role = String(membership.role || "").toUpperCase();
    if (!READ_ROLES.has(role) || !hasOrderReadPermission(membership)) return false;
    const membershipBusinessId = membership.business_id ? String(membership.business_id) : "";
    const membershipBranchId = membership.branch_id ? String(membership.branch_id) : "";
    if (membershipBusinessId === businessId) return !membershipBranchId || membershipBranchId === branchId;
    // Only a tenant-wide OWNER may enumerate businesses through the server.
    return role === "OWNER" && !membershipBusinessId && !membershipBranchId;
  });

  if (!eligibleMembership && !isPlatformAdmin) return reply(origin, { error: "ORDER_SCOPE_FORBIDDEN" }, 403);

  const { data: business, error: businessError } = await admin
    .from("businesses")
    .select("id,tenant_id,name,status")
    .eq("id", businessId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (businessError) return reply(origin, { error: "BUSINESS_LOOKUP_FAILED" }, 500);
  if (!business || String(business.status || "").toUpperCase() !== "ACTIVE") {
    return reply(origin, { error: "BUSINESS_NOT_AVAILABLE" }, 404);
  }

  const { data: branch, error: branchError } = await admin
    .from("branches")
    .select("id,tenant_id,business_id,name,status")
    .eq("id", branchId)
    .eq("tenant_id", tenantId)
    .eq("business_id", businessId)
    .maybeSingle();
  if (branchError) return reply(origin, { error: "BRANCH_LOOKUP_FAILED" }, 500);
  if (!branch || String(branch.status || "").toUpperCase() !== "ACTIVE") {
    return reply(origin, { error: "BRANCH_NOT_AVAILABLE" }, 404);
  }

  const { data: orders, error: ordersError } = await admin
    .from("orders")
    .select("id,tenant_id,business_id,branch_id,status,subtotal,discount,tax,delivery_fee,total_amount,currency,customer_name,customer_phone,delivery_address,items_json,notes,created_at,updated_at")
    .eq("tenant_id", tenantId)
    .eq("business_id", businessId)
    .eq("branch_id", branchId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (ordersError) return reply(origin, { error: "ORDER_LIST_FAILED" }, 500);

  const safeOrders = (orders || []).map((raw: any) => ({
    id: String(raw.id),
    status: String(raw.status || "PENDING").toUpperCase(),
    subtotal: Number(raw.subtotal || 0),
    discount: Number(raw.discount || 0),
    tax: Number(raw.tax || 0),
    deliveryFee: Number(raw.delivery_fee || 0),
    totalAmount: Number(raw.total_amount || 0),
    currency: String(raw.currency || "EGP"),
    customerName: String(raw.customer_name || ""),
    customerPhone: String(raw.customer_phone || ""),
    deliveryAddress: String(raw.delivery_address || ""),
    items: safeItems(raw.items_json),
    notes: String(raw.notes || ""),
    branchId: String(raw.branch_id || ""),
    createdAt: String(raw.created_at || ""),
    updatedAt: String(raw.updated_at || ""),
  }));

  return reply(origin, {
    ok: true,
    business: { id: businessId, name: String(business.name || "") },
    branch: { id: branchId, name: String(branch.name || "") },
    count: safeOrders.length,
    orders: safeOrders,
  });
});
