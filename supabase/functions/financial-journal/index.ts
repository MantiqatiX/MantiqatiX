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

  // The prior route accepted a client-authored POSTED journal through a
  // service-role client. The database RPC has no service_role EXECUTE grant
  // and no actor parameter. Keep the route closed until an actor-scoped,
  // source-ledger-derived journal posting contract is implemented.
  return json(origin, {
    error: "JOURNAL_POSTING_AUTHORITY_REQUIRED",
    message: "Direct journal posting is disabled until an actor-scoped ledger contract is approved.",
  }, 503);
});
