import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
const allowedOrigin = "https://mantiqatix.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store"
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && origin !== allowedOrigin) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403);
    return new Response("ok", { status: 200, headers: corsHeaders });
  }
  if (origin && origin !== allowedOrigin) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "AUTH_REQUIRED" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!url || !anonKey) return json({ error: "SERVER_MISCONFIGURED" }, 503);
  const userClient = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } }
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user || user.is_anonymous) return json({ error: "AUTH_REQUIRED" }, 401);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "INVALID_JSON" }, 400); }
  if (!body?.entry || typeof body.entry !== "object" || Array.isArray(body.entry) || !Array.isArray(body.lines) || body.lines.length === 0) {
    return json({ error: "JOURNAL_ENTRY_AND_LINES_REQUIRED" }, 400);
  }
  const tenantId = String(body.tenantId ?? body.entry.tenant_id ?? "");
  if (!tenantId) return json({ error: "TENANT_REQUIRED" }, 400);
  const entryId = String(body.entry.id ?? "");
  if (!entryId) return json({ error: "JOURNAL_ID_REQUIRED" }, 400);
  if (String(body.entry.status ?? "") !== "POSTED") return json({ error: "ONLY_POSTED_JOURNALS_SUPPORTED" }, 400);
  const entry = { ...body.entry, id: entryId, tenant_id: tenantId };
  const { data, error } = await userClient.rpc("post_financial_journal_backend", {
    p_user_id: user.id, p_entry: entry, p_lines: body.lines
  });
  if (error) {
    console.error("FINANCIAL_JOURNAL_POST_FAILED", error.code);
    return json({ error: "FINANCIAL_JOURNAL_FAILED" }, 400);
  }
  return json({ success: true, journal: data });
});
