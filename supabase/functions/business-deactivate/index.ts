import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const allowedOrigin = "https://islamnagy2022-eng.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  const origin = req.headers.get("Origin");
  if (origin && origin !== allowedOrigin) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "UNAUTHORIZED" }, 401);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  if (!url || !publicKey) return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500);

  const userClient = createClient(url, publicKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user || user.is_anonymous) return json({ error: "UNAUTHORIZED" }, 401);

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  const businessId = String(body?.businessId ?? "").trim();
  const reason = body?.reason == null ? null : String(body.reason).trim().slice(0, 1000);
  if (!businessId) return json({ error: "BUSINESS_ID_REQUIRED" }, 400);

  const { data, error } = await userClient.rpc("deactivate_business", {
    p_business_id: businessId,
    p_reason: reason,
  });
  if (error) {
    const message = error.message || "";
    const status =
      /not_authenticated/.test(message) ? 401 :
      /business_not_found/.test(message) ? 404 :
      /business_deactivation_forbidden/.test(message) ? 403 : 400;
    return json({ error: message || "BUSINESS_DEACTIVATION_FAILED" }, status);
  }
  return json({ success: true, ...(data ?? {}) });
});
