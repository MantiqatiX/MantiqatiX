import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const CANONICAL_ORIGIN = "https://mantiqatix.github.io";
const ALLOWED_ORIGINS = new Set([
  CANONICAL_ORIGIN,
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

const admin = SUPABASE_URL && SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

function headersFor(origin: string | null): HeadersInit {
  return {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    ...(origin && ALLOWED_ORIGINS.has(origin)
      ? { "Access-Control-Allow-Origin": origin }
      : {}),
  };
}

function reply(origin: string | null, body: unknown, status = 200, requestId?: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...headersFor(origin),
      ...(requestId ? { "X-Request-Id": requestId } : {}),
    },
  });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TIER_RE = /^[A-Z0-9_]{2,64}$/;

Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID();
  const origin = req.headers.get("Origin");

  if (req.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return reply(null, { error: "ORIGIN_NOT_ALLOWED" }, 403, requestId);
    }
    return new Response("ok", { status: 200, headers: headersFor(origin) });
  }

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return reply(null, { error: "ORIGIN_NOT_ALLOWED" }, 403, requestId);
  }
  if (req.method !== "POST") {
    return reply(origin, { error: "METHOD_NOT_ALLOWED" }, 405, requestId);
  }
  if (!admin) {
    return reply(origin, { error: "SERVER_MISCONFIGURED" }, 503, requestId);
  }

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return reply(origin, { error: "AUTH_REQUIRED" }, 401, requestId);
  }

  const token = authorization.slice(7).trim();
  if (!token) return reply(origin, { error: "AUTH_REQUIRED" }, 401, requestId);

  const { data: authData, error: authError } = await admin.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user || user.is_anonymous) {
    return reply(origin, { error: "AUTH_REQUIRED" }, 401, requestId);
  }

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return reply(origin, { error: "INVALID_JSON" }, 400, requestId);

  const businessId = String(body.businessId ?? "").trim();
  const tierCode = String(body.tierCode ?? "").trim().toUpperCase();
  const sector = String(body.sector ?? "").trim().toUpperCase();
  const trialDays = Number(body.trialDays ?? 0);
  const idempotencyKey = String(body.idempotencyKey ?? "").trim();

  if (!UUID_RE.test(businessId) || !TIER_RE.test(tierCode) ||
      !sector || sector.length > 64 ||
      !Number.isInteger(trialDays) || trialDays < 1 || trialDays > 90 ||
      !idempotencyKey || idempotencyKey.length > 200) {
    return reply(origin, { error: "INVALID_REQUEST" }, 400, requestId);
  }

  const { data: membership, error: membershipError } = await admin
    .from("user_memberships")
    .select("id, role, tenant_id, business_id, status")
    .eq("user_id", user.id)
    .eq("business_id", businessId)
    .eq("status", "ACTIVE")
    .in("role", ["OWNER", "BUSINESS_OWNER"])
    .limit(1)
    .maybeSingle();

  if (membershipError) {
    console.error(JSON.stringify({ requestId, stage: "membership_lookup", code: membershipError.code }));
    return reply(origin, { error: "AUTHORIZATION_CHECK_FAILED" }, 500, requestId);
  }
  if (!membership) return reply(origin, { error: "SUBSCRIPTION_FORBIDDEN" }, 403, requestId);

  const { data: subscription, error: rpcError } = await admin.rpc("start_business_trial_backend", {
    p_business_id: businessId,
    p_tier_code: tierCode,
    p_sector: sector,
    p_trial_days: trialDays,
    p_idempotency_key: idempotencyKey,
    p_actor_user_id: user.id,
  });

  if (rpcError) {
    const message = rpcError.message ?? "";
    const status = /FORBIDDEN|SUBSCRIPTION_FORBIDDEN/.test(message) ? 403
      : /ALREADY_EXISTS|IDEMPOTENCY_MISMATCH/.test(message) ? 409
      : /INVALID|UNAVAILABLE|REQUIRED|NOT_FOUND|LEGAL_/.test(message) ? 400
      : 500;
    console.error(JSON.stringify({ requestId, stage: "start_business_trial_backend", code: rpcError.code }));
    return reply(origin, { error: "TRIAL_ACTIVATION_FAILED", requestId }, status, requestId);
  }

  return reply(origin, { success: true, subscription, requestId }, 200, requestId);
});
