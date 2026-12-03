import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const ALLOWED_ORIGINS = new Set([
  "https://mantiqatix.github.io",
  "http://localhost:5173",
]);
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

Deno.serve(async (req: Request) => {
  const requestId = req.headers.get("x-request-id")?.trim() || crypto.randomUUID();
  const origin = req.headers.get("Origin");

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return reply(origin, requestId, { error: "ORIGIN_NOT_ALLOWED", requestId }, 403);
  }
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: cors(origin) });
  if (req.method !== "POST") return reply(origin, requestId, { error: "METHOD_NOT_ALLOWED", requestId }, 405);
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return reply(origin, requestId, { error: "SERVER_MISCONFIGURED", requestId }, 503);
  }

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return reply(origin, requestId, { error: "UNAUTHENTICATED", requestId }, 401);
  }

  try {
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user || user.is_anonymous) {
      return reply(origin, requestId, { error: "UNAUTHENTICATED", requestId }, 401);
    }

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply(origin, requestId, { error: "INVALID_JSON", requestId }, 400);
    }

    const required = [
      "id", "tenant_id", "business_id", "purchase_order_id", "receipt_number",
      "warehouse_id", "product_id", "received_quantity", "unit_cost",
    ];
    if (required.some((key) => body[key] === undefined || body[key] === null || String(body[key]).trim() === "")) {
      return reply(origin, requestId, { error: "INVALID_RECEIPT_INPUT", requestId }, 400);
    }

    const businessId = String(body.business_id).trim();
    const productId = String(body.product_id).trim();
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(businessId) || !uuidPattern.test(productId) ||
        String(body.id).trim().length > 120 || String(body.receipt_number).trim().length > 120) {
      return reply(origin, requestId, { error: "INVALID_RECEIPT_INPUT", requestId }, 400);
    }

    const receivedQuantity = Number(body.received_quantity);
    const unitCost = Number(body.unit_cost);
    if (!Number.isFinite(receivedQuantity) || receivedQuantity <= 0 || receivedQuantity > 1_000_000_000 ||
        !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 1_000_000_000_000) {
      return reply(origin, requestId, { error: "INVALID_RECEIPT_INPUT", requestId }, 400);
    }

    const { data, error } = await userClient.rpc("receive_purchase_stock_backend", {
      p_id: String(body.id).trim(),
      p_tenant_id: String(body.tenant_id).trim(),
      p_business_id: businessId,
      p_purchase_order_id: String(body.purchase_order_id).trim(),
      p_receipt_number: String(body.receipt_number).trim(),
      p_warehouse_id: String(body.warehouse_id).trim(),
      p_product_id: productId,
      p_received_quantity: receivedQuantity,
      p_unit_cost: unitCost,
    });

    if (error) {
      const code = String(error.message ?? "").split(":")[0].trim();
      const status =
        code === "UNAUTHENTICATED" ? 401 :
        code === "PURCHASE_RECEIVING_ROLE_REQUIRED" ? 403 :
        ["RECEIPT_NUMBER_IN_USE", "RECEIPT_IDEMPOTENCY_RACE", "STOCK_BALANCE_SCOPE_MISMATCH", "PURCHASE_ORDER_NOT_APPROVED"].includes(code) ? 409 :
        ["INVALID_RECEIPT_INPUT", "BUSINESS_INVALID", "WAREHOUSE_INVALID", "PURCHASE_ORDER_INVALID", "PRODUCT_INVALID"].includes(code) ? 400 : 500;
      return reply(origin, requestId, { error: code || "PURCHASE_RECEIPT_FAILED", requestId }, status);
    }

    return reply(origin, requestId, { ...((data && typeof data === "object") ? data as Record<string, unknown> : { result: data }), requestId }, 200);
  } catch (error) {
    console.error(JSON.stringify({ requestId, error: error instanceof Error ? error.message : "UNKNOWN" }));
    return reply(origin, requestId, { error: "PURCHASE_RECEIPT_FAILED", requestId }, 500);
  }
});
