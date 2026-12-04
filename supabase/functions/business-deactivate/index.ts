import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const ALLOWED_ORIGINS = new Set([
  "https://mantiqatix.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

const headersFor = (origin: string | null): HeadersInit => ({
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
  "Vary": "Origin",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  ...(origin && ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
});

const reply = (origin: string | null, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: headersFor(origin) });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.has(origin)) return reply(null, { error: "ORIGIN_NOT_ALLOWED" }, 403);
    return new Response("ok", { status: 200, headers: headersFor(origin) });
  }
  if (origin && !ALLOWED_ORIGINS.has(origin)) return reply(null, { error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method !== "POST") return reply(origin, { error: "METHOD_NOT_ALLOWED" }, 405);
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return reply(origin, { error: "SERVER_MISCONFIGURED" }, 503);

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return reply(origin, { error: "AUTH_REQUIRED" }, 401);

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  const user = authData?.user;
  if (authError || !user || user.is_anonymous) return reply(origin, { error: "AUTH_REQUIRED" }, 401);

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return reply(origin, { error: "INVALID_JSON" }, 400);
  const businessId = String(body.businessId ?? "").trim();
  const reason = body.reason == null ? null : String(body.reason).trim();
  if (!UUID_RE.test(businessId) || (reason !== null && reason.length > 500)) {
    return reply(origin, { error: "INVALID_REQUEST" }, 400);
  }

  const { data, error } = await userClient.rpc("deactivate_business", {
    p_business_id: businessId,
    p_reason: reason,
  });
  if (error) {
    const status = /not_authenticated/i.test(error.message) ? 401
      : /business_not_found/i.test(error.message) ? 404
      : /forbidden|not_authorized/i.test(error.message) ? 403
      : /invalid/i.test(error.message) ? 400
      : 500;
    return reply(origin, { error: "BUSINESS_DEACTIVATION_FAILED" }, status);
  }
  return reply(origin, data);
});
