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
    const tenantId = String(body.tenant_id ?? "").trim();
    const businessId = String(body.business_id ?? "").trim();
    const purchaseOrderId = String(body.purchase_order_id ?? "").trim();
    const purchaseOrderItemId = String(body.purchase_order_item_id ?? "").trim();
    const receiptNumber = String(body.receipt_number ?? "").trim();
    const warehouseId = String(body.warehouse_id ?? "").trim();
    const productId = String(body.product_id ?? "").trim();
    const receivedQuantity = Number(body.received_quantity);
    if (id.length < 8 || id.length > 120 || !tenantId || tenantId.length > 160 ||
        !purchaseOrderId || purchaseOrderId.length > 120 || !purchaseOrderItemId || purchaseOrderItemId.length > 120 ||
        !receiptNumber || receiptNumber.length > 120 || !warehouseId || warehouseId.length > 120 ||
        !uuid.test(businessId) || !uuid.test(productId) ||
        !Number.isFinite(receivedQuantity) || receivedQuantity <= 0 || receivedQuantity > 1_000_000_000) {
      return reply(origin, requestId, { error: "INVALID_RECEIPT_INPUT", requestId }, 400);
    }

    const { data, error } = await userClient.rpc("receive_purchase_order_item_backend", {
      p_id: id,
      p_tenant_id: tenantId,
      p_business_id: businessId,
      p_purchase_order_id: purchaseOrderId,
      p_purchase_order_item_id: purchaseOrderItemId,
      p_receipt_number: receiptNumber,
      p_warehouse_id: warehouseId,
      p_product_id: productId,
      p_received_quantity: receivedQuantity,
    });
    if (error) {
      const code = String(error.message ?? "").split(":")[0].trim();
      const status = code === "UNAUTHENTICATED" ? 401 :
        code === "PURCHASE_RECEIVING_ROLE_REQUIRED" ? 403 :
        ["RECEIPT_NUMBER_IN_USE", "RECEIPT_IDEMPOTENCY_RACE", "STOCK_BALANCE_SCOPE_MISMATCH", "PURCHASE_ORDER_NOT_APPROVED", "PURCHASE_ORDER_OVER_RECEIVED"].includes(code) ? 409 :
        ["INVALID_RECEIPT_INPUT", "BUSINESS_INVALID", "PURCHASE_ORDER_INVALID", "PURCHASE_ORDER_LINE_INVALID", "WAREHOUSE_INVALID", "PRODUCT_INVALID"].includes(code) ? 400 : 500;
      return reply(origin, requestId, { error: code || "PURCHASE_RECEIPT_FAILED", requestId }, status);
    }
    return reply(origin, requestId, { ...(data && typeof data === "object" ? data as Record<string, unknown> : { result: data }), requestId });
  } catch (error) {
    const code = error instanceof SyntaxError ? "INVALID_JSON" : "PURCHASE_RECEIPT_FAILED";
    console.error(JSON.stringify({ requestId, error: error instanceof Error ? error.message : "UNKNOWN" }));
    return reply(origin, requestId, { error: code, requestId }, code === "INVALID_JSON" ? 400 : 500);
  }
});