import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  try {
    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return json({ error: "AUTH_REQUIRED" }, 401);
    const token = authorization.slice(7).trim();
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return json({ error: "SERVER_MISCONFIGURED" }, 500);

    const service = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const userClient = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await service.auth.getUser(token);
    if (authError || !user || user.is_anonymous) return json({ error: "AUTH_REQUIRED" }, 401);

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!body) return json({ error: "INVALID_JSON" }, 400);
    const tenantId = String(body.tenantId ?? "").trim();
    if (!tenantId || tenantId.length > 128) return json({ error: "TENANT_REQUIRED" }, 400);

    const { data: tenant, error: tenantError } = await service.from("tenants")
      .select("id,status").eq("id", tenantId).maybeSingle();
    if (tenantError) throw tenantError;
    if (!tenant || String(tenant.status || "").toUpperCase() !== "ACTIVE") {
      return json({ error: "ACTIVE_TENANT_REQUIRED" }, 404);
    }

    const { data: memberships, error: membershipError } = await service.from("user_memberships")
      .select("role,business_id,branch_id").eq("user_id", user.id).eq("tenant_id", tenantId).eq("status", "ACTIVE");
    if (membershipError) throw membershipError;
    const tenantApprover = (memberships || []).some((membership: any) =>
      ["OWNER", "ADMIN"].includes(String(membership.role || "").toUpperCase())
      && !membership.business_id && !membership.branch_id
    );

    const { data: registryRoles, error: registryError } = await userClient.rpc("mnty_platform_admin_list_custom_roles");
    const registeredPlatformAdmin = !registryError && Array.isArray(registryRoles);
    if (!tenantApprover && !registeredPlatformAdmin) return json({ error: "FORBIDDEN" }, 403);

    const { data: approvals, error } = await service.from("approval_requests")
      .select("id,tenant_id,organization_id,business_id,branch_id,request_type,entity_type,entity_id,requested_by,status,priority,reason,metadata,created_at,updated_at")
      .eq("tenant_id", tenantId).order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    return json({ success: true, approvals: approvals ?? [] });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "APPROVAL_LIST_FAILED" }, 400);
  }
});
