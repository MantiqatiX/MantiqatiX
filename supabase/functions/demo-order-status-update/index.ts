import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://islamnagy2022-eng.github.io",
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

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply({ error: "INVALID_BODY" }, 400, origin);
    body = parsed as Record<string, unknown>;
  } catch {
    return reply({ error: "INVALID_JSON" }, 400, origin);
  }
  const orderId = String(body.orderId || "");
  const tenantId = String(body.tenantId || "MNTY-PLATFORM");
  const newStatus = String(body.newStatus || "").trim().toUpperCase();
  const reason = typeof body.reason === "string" ? body.reason.slice(0, 500) : null;
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || tenantId !== "MNTY-PLATFORM") return reply({ error: "INVALID_ORDER_SCOPE" }, 400, origin);
  if (!["CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].includes(newStatus)) return reply({ error: "INVALID_ORDER_STATUS" }, 400, origin);

  // Do not let this DEMO endpoint mutate any non-synthetic order in the isolated project.
  const { data: order, error: orderError } = await admin.from("orders")
    .select("id,tenant_id,business_id,branch_id,customer_id,status,metadata")
    .eq("id", orderId).eq("tenant_id", tenantId).maybeSingle();
  if (orderError) return reply({ error: "DEMO_ORDER_LOOKUP_FAILED" }, 500, origin);
  if (!order) return reply({ error: "ORDER_NOT_FOUND" }, 404, origin);
  if (order.customer_id === user.id && newStatus === "CANCELLED" && !["PENDING", "CREATED"].includes(String(order.status || "").toUpperCase())) {
    return reply({ error: "CUSTOMER_CANCELLATION_NOT_ALLOWED" }, 403, origin);
  }
  if (order.metadata?.environment !== "DEMO" ||
      order.metadata?.payments_enabled !== false ||
      order.metadata?.synthetic_only !== true ||
      order.metadata?.source !== "MANTIQATIX_DEMO") {
    return reply({ error: "DEMO_ORDER_SCOPE_REQUIRED" }, 403, origin);
  }

  const { data: business, error: businessError } = await admin.from("businesses")
    .select("id,settings,status")
    .eq("id", order.business_id).eq("tenant_id", tenantId).eq("status", "ACTIVE").maybeSingle();
  if (businessError) return reply({ error: "DEMO_BUSINESS_LOOKUP_FAILED" }, 500, origin);
  const sector = String(business?.settings?.sector_code || "").toUpperCase();
  if (!business || business.settings?.environment !== "DEMO" ||
      !["FOOD", "PHARMACY", "STORE"].includes(sector)) {
    return reply({ error: "DEMO_BUSINESS_SCOPE_REQUIRED" }, 403, origin);
  }

  const { data: branch, error: branchError } = await admin.from("branches")
    .select("id,settings,status")
    .eq("id", order.branch_id).eq("business_id", order.business_id)
    .eq("tenant_id", tenantId).eq("status", "ACTIVE").maybeSingle();
  if (branchError) return reply({ error: "DEMO_BRANCH_LOOKUP_FAILED" }, 500, origin);
  if (!branch || branch.settings?.environment !== "DEMO") {
    return reply({ error: "DEMO_BRANCH_SCOPE_REQUIRED" }, 403, origin);
  }

  const { data, error } = await admin.rpc("update_order_status_backend", {
    p_order_id: orderId,
    p_tenant_id: tenantId,
    p_user_id: user.id,
    p_new_status: newStatus,
    p_reason: reason,
  });
  if (error) {
    console.error("demo order status update failed", error.message);
    return reply({ error: "DEMO_ORDER_STATUS_UPDATE_FAILED", detail: error.message || "RPC_FAILED" }, 400, origin);
  }
  return reply({ ok: true, order: data, payments_enabled: false }, 200, origin);
});