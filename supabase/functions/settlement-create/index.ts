import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { canCreateMerchantSettlement } from "./_shared/settlement-authorization.mjs";

const ALLOWED_ORIGINS = new Set([
  "https://mantiqatix.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);
const headers = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://mantiqatix.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
});
const json = (origin: string | null, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: headers(origin) });

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && !ALLOWED_ORIGINS.has(origin)) return json(origin, { error: "ORIGIN_NOT_ALLOWED" }, 403);
    return new Response("ok", { status: 200, headers: headers(origin) });
  }
  if (origin && !ALLOWED_ORIGINS.has(origin)) return json(origin, { error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method !== "POST") return json(origin, { error: "METHOD_NOT_ALLOWED" }, 405);

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json(origin, { error: "AUTH_REQUIRED" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !serviceRole || !anonKey) return json(origin, { error: "SERVER_MISCONFIGURED" }, 500);

  const admin = createClient(url, serviceRole, { auth: { autoRefreshToken: false, persistSession: false } });
  const token = authorization.slice(7).trim();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user || authData.user.is_anonymous) return json(origin, { error: "AUTH_REQUIRED" }, 401);

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json(origin, { error: "INVALID_BODY" }, 400);
    body = parsed as Record<string, unknown>;
  } catch {
    return json(origin, { error: "INVALID_JSON" }, 400);
  }

  const id = String(body.id ?? "").trim();
  const tenantId = String(body.tenantId ?? "").trim();
  const businessId = String(body.businessId ?? "").trim();
  const beneficiaryType = String(body.beneficiaryType ?? "").trim().toUpperCase();
  const beneficiaryId = String(body.beneficiaryId ?? "").trim();
  const channel = String(body.channel ?? "").trim().toUpperCase();
  const gross = Number(body.gross);
  const platformFee = Number(body.platformFee);
  const net = Number(body.net);
  const voucher = Number(body.voucher);
  const referenceId = body.referenceId == null ? null : String(body.referenceId).trim();

  if (!id || id.length > 128 || !tenantId || tenantId.length > 160 || !businessId ||
      !beneficiaryType || !beneficiaryId || !channel) {
    return json(origin, { error: "MISSING_OR_INVALID_FIELD" }, 400);
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(businessId)) {
    return json(origin, { error: "INVALID_BUSINESS_ID" }, 400);
  }
  if (![gross, platformFee, net, voucher].every(Number.isFinite) ||
      gross <= 0 || platformFee < 0 || net < 0 || voucher < 0 ||
      Math.round(gross * 100) !== Math.round((platformFee + net + voucher) * 100)) {
    return json(origin, { error: "INVALID_SETTLEMENT_BREAKDOWN" }, 400);
  }
  if (referenceId && referenceId.length > 200) return json(origin, { error: "REFERENCE_TOO_LONG" }, 400);

  const { data: business, error: businessError } = await admin.from("businesses")
    .select("id,tenant_id,status")
    .eq("id", businessId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (businessError) return json(origin, { error: "BUSINESS_LOOKUP_FAILED" }, 500);
  if (!business || String(business.status ?? "").toUpperCase() !== "ACTIVE") {
    return json(origin, { error: "BUSINESS_NOT_ACTIVE" }, 404);
  }

  const { data: memberships, error: membershipError } = await admin.from("user_memberships")
    .select("id,tenant_id,business_id,branch_id,role,status")
    .eq("user_id", authData.user.id)
    .eq("tenant_id", tenantId)
    .eq("business_id", businessId)
    .is("branch_id", null)
    .eq("status", "ACTIVE")
    .in("role", ["OWNER", "BUSINESS_OWNER", "ADMIN", "ACCOUNTANT", "FINANCE_MANAGER", "FINANCE"])
    .limit(100);
  if (membershipError) return json(origin, { error: "MEMBERSHIP_LOOKUP_FAILED" }, 500);

  if (!canCreateMerchantSettlement({
    memberships,
    tenantId,
    businessId,
    beneficiaryType,
    beneficiaryId,
    businessActive: true,
  })) {
    return json(origin, { error: "BUSINESS_FINANCE_SCOPE_REQUIRED" }, 403);
  }

  const userClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await userClient.rpc("create_settlement_backend", {
    p_id: id,
    p_tenant_id: tenantId,
    p_beneficiary_type: "MERCHANT",
    p_beneficiary_id: businessId,
    p_gross: gross,
    p_platform_fee: platformFee,
    p_net: net,
    p_voucher: voucher,
    p_channel: channel,
    p_reference_id: referenceId,
  });
  if (error) {
    console.error("SETTLEMENT_CREATE_FAILED", { code: error.code || "UNKNOWN" });
    return json(origin, { error: "SETTLEMENT_CREATE_FAILED" }, 400);
  }
  return json(origin, { success: true, settlement: data });
});
