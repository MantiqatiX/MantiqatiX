import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const URL = Deno.env.get("SUPABASE_URL") ?? "";
const KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const ORIGINS = new Set(["https://mantiqatix.github.io", "http://localhost:5173"]);
const headers = (origin: string | null) => ({ "Access-Control-Allow-Origin": origin && ORIGINS.has(origin) ? origin : "https://mantiqatix.github.io", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-request-id", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" });
const reply = (origin: string | null, requestId: string, body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers(origin), "Content-Type": "application/json", "Cache-Control": "no-store", "X-Request-Id": requestId } });
Deno.serve(async (req: Request) => {
  const candidateRequestId = req.headers.get("x-request-id")?.trim() ?? "";
  const requestId = /^[A-Za-z0-9._:-]{1,64}$/.test(candidateRequestId) ? candidateRequestId : crypto.randomUUID();
  const origin = req.headers.get("Origin");
  if (origin && !ORIGINS.has(origin)) return reply(origin, requestId, { error: "ORIGIN_NOT_ALLOWED", requestId }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: headers(origin) });
  if (req.method !== "POST") return reply(origin, requestId, { error: "METHOD_NOT_ALLOWED", requestId }, 405);
  if (!URL || !KEY) return reply(origin, requestId, { error: "SERVER_MISCONFIGURED", requestId }, 503);
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return reply(origin, requestId, { error: "UNAUTHENTICATED", requestId }, 401);
  try {
    const client = createClient(URL, KEY, { auth: { autoRefreshToken: false, persistSession: false }, global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user || user.is_anonymous) return reply(origin, requestId, { error: "UNAUTHENTICATED", requestId }, 401);
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 16_000) return reply(origin, requestId, { error: "REQUEST_TOO_LARGE", requestId }, 413);
    const body = JSON.parse(raw) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) return reply(origin, requestId, { error: "INVALID_BODY", requestId }, 400);
    const tenantId = String(body.tenantId ?? "").trim(), businessId = String(body.businessId ?? "").trim();
    const branchId = body.branchId == null || String(body.branchId).trim() === "" ? null : String(body.branchId).trim();
    const limit = Number(body.limit ?? 50), offset = Number(body.offset ?? 0);
    if (!tenantId || tenantId.length > 160 || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(businessId) || (branchId !== null && branchId.length > 120) || !Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 100_000) return reply(origin, requestId, { error: "INVALID_PURCHASE_ORDER_QUERY", requestId }, 400);
    const { data, error } = await client.rpc("list_purchase_orders_backend", { p_tenant_id: tenantId, p_business_id: businessId, p_branch_id: branchId, p_limit: limit, p_offset: offset });
    if (error) {
      const code = String(error.message ?? "").split(":")[0].trim();
      const status = code === "UNAUTHENTICATED" ? 401 : code === "PURCHASE_ORDER_READ_FORBIDDEN" ? 403 : ["INVALID_PURCHASE_ORDER_QUERY", "BUSINESS_INVALID", "BRANCH_INVALID"].includes(code) ? 400 : 500;
      return reply(origin, requestId, { error: code || "PURCHASE_ORDER_LIST_FAILED", requestId }, status);
    }
    return reply(origin, requestId, { ...(data && typeof data === "object" ? data as Record<string, unknown> : { result: data }), requestId });
  } catch (error) {
    const code = error instanceof SyntaxError ? "INVALID_JSON" : "PURCHASE_ORDER_LIST_FAILED";
    console.error(JSON.stringify({ requestId, error: error instanceof Error ? error.message : "UNKNOWN" }));
    return reply(origin, requestId, { error: code, requestId }, code === "INVALID_JSON" ? 400 : 500);
  }
});