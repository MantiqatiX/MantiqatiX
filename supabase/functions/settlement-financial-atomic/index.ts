import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set(["https://mantiqatix.github.io", "http://localhost:5173", "http://127.0.0.1:5173"]);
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
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !anonKey) return json(origin, { error: "SERVER_AUTH_CONFIGURATION_MISSING" }, 500);
  const userClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${authorization.slice(7).trim()}` } },
  });
  const { data: { user }, error } = await userClient.auth.getUser();
  if (error || !user || user.is_anonymous) return json(origin, { error: "AUTH_REQUIRED" }, 401);

  // The previous implementation posted client-supplied gross/fee/net/voucher
  // amounts using a service-role RPC. No authoritative obligation-allocation
  // contract currently proves that those amounts are owed to this beneficiary.
  // Fail closed until a ledger-derived, actor-scoped, idempotent RPC replaces it.
  return json(origin, {
    error: "SETTLEMENT_LEDGER_AUTHORITY_REQUIRED",
    message: "Settlement posting is temporarily disabled until ledger-derived authorization and amount allocation are approved.",
  }, 503);
});
