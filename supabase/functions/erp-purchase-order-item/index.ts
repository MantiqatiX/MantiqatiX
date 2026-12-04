import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const ALLOWED_ORIGINS = new Set(["https://mantiqatix.github.io", "http://localhost:5173"]);
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://mantiqatix.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-request-id",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const reply = (origin: string | null, requestId: string, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store", "X-Request-Id": requestId },
  });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  const candidateRequestId = req.headers.get("x-request-id")?.trim() ?? "";
  const requestId = /^[A-Za-z0-9._:-]{1,64}$/.test(candidateRequestId) ? candidateRequestId : crypto.randomUUID();
  const origin = req.headers.get("Origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) return reply(origin, requestId, { error: "ORIGIN_NOT_ALLOWED", requestId }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, requestId, { error: "METHOD_NOT_ALLOWED", requestId }, 405);
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return reply(origin, requestId, { error: "SERVER_MISCONFIGURED", requestId }, 503);
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return reply(origin, requestId, { error: "UNAUTHENTICATED", requestId }, 401);

  try {
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user || user.is_anonymous) return reply(origin, requestId, { error: "UNAUTHENTICATED", requestId }, 401);
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 32_000) return reply(origin, requestId, { error: "REQUEST_TOO_LARGE", requestId }, 413);
    const body = JSON.parse(raw) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply(origin, requestId, { error: "INVALID_BODY", requestId }, 400);

    const id = String(body.id ?? "").trim();
    const tenantId = String(body.tenantId ?? "").trim();
    const purchaseOrderId = String(body.purchaseOrderId ?? "").trim();
    const businessId = String(body.businessId ?? "").trim();
    const productId = String(body.productId ?? "").trim();
    const lineNumber = Number(body.lineNumber);
    const orderedQuantity = Number(body.orderedQuantity);
    const unitCost = Number(body.unitCost);
    if (id.length < 8 || id.length > 120 || !tenantId || tenantId.length > 160 ||
        !purchaseOrderId || purchaseOrderId.length > 120 || !uuid.test(businessId) || !uuid.test(productId) ||
        !Number.isInteger(lineNumber) || lineNumber < 1 || lineNumber > 10_000 ||
        !Number.isFinite(orderedQuantity) || orderedQuantity <= 0 || orderedQuantity > 1_000_000_000 ||
        !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 1_000_000_000_000) {
      return reply(origin, requestId, { error: "INVALID_PURCHASE_ORDER_ITEM", requestId }, 400);
    }

    const { data, error } = await userClient.rpc("add_purchase_order_item_backend", {
      p_id: id,
      p_tenant_id: tenantId,
      p_business_id: businessId,
      p_purchase_order_id: purchaseOrderId,
      p_line_number: lineNumber,
      p_product_id: productId,
      p_ordered_quantity: orderedQuantity,
      p_unit_cost: unitCost,
    });
    if (error) {
      const code = String(error.message ?? "").split(":")[0].trim();
      const status = code === "UNAUTHENTICATED" ? 401 :
        code === "PURCHASE_ORDER_MANAGEMENT_ROLE_REQUIRED" ? 403 :
        ["PURCHASE_ORDER_NOT_EDITABLE", "PURCHASE_ORDER_LINE_NUMBER_IN_USE"].includes(code) ? 409 :
        ["INVALID_PURCHASE_ORDER_ITEM", "BUSINESS_INVALID", "PURCHASE_ORDER_INVALID", "PURCHASE_ORDER_PRODUCT_INVALID", "PURCHASE_ORDER_DISCOUNT_EXCEEDS_TOTAL"].includes(code) ? 400 : 500;
      return reply(origin, requestId, { error: code || "PURCHASE_ORDER_ITEM_FAILED", requestId }, status);
    }
    return reply(origin, requestId, { ...(data && typeof data === "object" ? data as Record<string, unknown> : { result: data }), requestId });
  } catch (error) {
    const code = error instanceof SyntaxError ? "INVALID_JSON" : "PURCHASE_ORDER_ITEM_FAILED";
    console.error(JSON.stringify({ requestId, error: error instanceof Error ? error.message : "UNKNOWN" }));
    return reply(origin, requestId, { error: code, requestId }, code === "INVALID_JSON" ? 400 : 500);
  }
});