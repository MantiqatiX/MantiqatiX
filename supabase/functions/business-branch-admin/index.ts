import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { canCreateBusinessBranch, canUpdateBusinessBranchLocation, isPlatformRootMembership, validateBranchLocationCoordinates } from "./authorization.mjs";

const allowedOrigins = new Set([
  "https://mantiqatix.github.io",
  "http://localhost:3000",
  "http://localhost:5173",
]);

const headersFor = (origin: string | null) => ({
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
});

const out = (origin: string | null, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: headersFor(origin) });

function branchCode(name: string) {
  const prefix = name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
  return (prefix || "BRANCH") + "-" + crypto.randomUUID().slice(0, 8).toUpperCase();
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (origin && !allowedOrigins.has(origin)) return out(origin, { error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: headersFor(origin) });
  if (req.method !== "POST") return out(origin, { error: "METHOD_NOT_ALLOWED" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return out(origin, { error: "AUTH_REQUIRED" }, 401);
  const token = authorization.slice(7).trim();
  if (!token) return out(origin, { error: "AUTH_REQUIRED" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return out(origin, { error: "SERVER_MISCONFIGURED" }, 500);

  const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: userData, error: userError } = await db.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user || user.is_anonymous) return out(origin, { error: "UNAUTHORIZED" }, 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return out(origin, { error: "INVALID_JSON" }, 400);
  }
  if (!isObject(body)) return out(origin, { error: "INVALID_BODY" }, 400);

  const action = String(body.action || "CREATE").trim().toUpperCase();
  if (action === "READ_LOCATION" || action === "UPDATE_LOCATION") {
    const tenantId = String(body.tenantId ?? "").trim();
    const businessId = String(body.businessId ?? "").trim();
    const branchId = String(body.branchId ?? "").trim();
    if (!tenantId || tenantId.length > 160 || !businessId || !branchId || branchId.length > 128 || !/^[a-z0-9_-]+$/i.test(branchId)) {
      return out(origin, { error: "INVALID_BRANCH_LOCATION_SCOPE" }, 400);
    }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(businessId)) {
      return out(origin, { error: "INVALID_BUSINESS_ID" }, 400);
    }

    let latitude: number | null = null;
    let longitude: number | null = null;
    if (action === "UPDATE_LOCATION") {
      const parsedCoordinates = validateBranchLocationCoordinates(body.latitude, body.longitude);
      if (!parsedCoordinates.valid) {
        return out(origin, { error: parsedCoordinates.error }, 400);
      }
      if (typeof parsedCoordinates.latitude !== "number" || typeof parsedCoordinates.longitude !== "number") {
        return out(origin, { error: "INVALID_BRANCH_COORDINATES" }, 400);
      }
      latitude = parsedCoordinates.latitude;
      longitude = parsedCoordinates.longitude;
    }

    try {
      const { data: memberships, error: membershipError } = await db.from("user_memberships")
        .select("id,tenant_id,business_id,branch_id,role,status,permissions")
        .eq("user_id", user.id)
        .eq("tenant_id", tenantId)
        .is("branch_id", null)
        .eq("status", "ACTIVE")
        .in("role", ["OWNER", "BUSINESS_OWNER", "ADMIN"])
        .limit(100);
      if (membershipError) return out(origin, { error: "MEMBERSHIP_READ_FAILED" }, 500);

      const authorized = (memberships || []).some((membership: any) =>
        canUpdateBusinessBranchLocation(membership, { tenantId, businessId })
      );
      if (!authorized) return out(origin, { error: "BRANCH_LOCATION_WRITE_FORBIDDEN" }, 403);

      const { data: business, error: businessError } = await db.from("businesses")
        .select("id,status,organization_id")
        .eq("id", businessId)
        .eq("tenant_id", tenantId)
        .maybeSingle();
      if (businessError) return out(origin, { error: "BUSINESS_READ_FAILED" }, 500);
      if (!business || String(business.status || "").toUpperCase() !== "ACTIVE") {
        return out(origin, { error: "BUSINESS_NOT_ACTIVE" }, 404);
      }

      const branchQuery = db.from("branches")
        .select("id,name,code,latitude,longitude,organization_id,updated_at")
        .eq("id", branchId)
        .eq("tenant_id", tenantId)
        .eq("business_id", businessId)
        .eq("status", "ACTIVE");
      if (action === "READ_LOCATION") {
        const { data: selectedBranch, error: branchError } = await branchQuery.maybeSingle();
        if (branchError) return out(origin, { error: "BRANCH_READ_FAILED" }, 500);
        if (!selectedBranch) return out(origin, { error: "BRANCH_NOT_FOUND" }, 404);
        return out(origin, {
          success: true,
          branch: {
            id: selectedBranch.id,
            latitude: selectedBranch.latitude == null ? null : Number(selectedBranch.latitude),
            longitude: selectedBranch.longitude == null ? null : Number(selectedBranch.longitude),
          },
        });
      }

      const { data: previousBranch, error: previousBranchError } = await branchQuery.maybeSingle();
      if (previousBranchError) return out(origin, { error: "BRANCH_READ_FAILED" }, 500);
      if (!previousBranch) return out(origin, { error: "BRANCH_NOT_FOUND" }, 404);

      // Compare-and-swap prevents concurrent owner updates from overwriting one another silently.
      const updatedAt = new Date().toISOString();
      let updateQuery = db.from("branches")
        .update({ latitude, longitude, updated_at: updatedAt })
        .eq("id", branchId)
        .eq("tenant_id", tenantId)
        .eq("business_id", businessId)
        .eq("status", "ACTIVE")
        .eq("updated_at", previousBranch.updated_at);
      const { data: updatedBranch, error: updateError } = await updateQuery
        .select("id,latitude,longitude,updated_at")
        .maybeSingle();
      if (updateError) return out(origin, { error: "BRANCH_LOCATION_UPDATE_FAILED" }, 500);
      if (!updatedBranch) return out(origin, { error: "BRANCH_LOCATION_CHANGED_REFRESH" }, 409);

      const { error: auditError } = await db.from("audit_logs").insert({
        id: crypto.randomUUID(),
        tenant_id: tenantId,
        organization_id: business.organization_id ?? previousBranch.organization_id ?? null,
        business_id: businessId,
        branch_id: branchId,
        actor_user_id: user.id,
        action: "BUSINESS_BRANCH_LOCATION_UPDATED",
        entity_type: "BRANCH",
        entity_id: branchId,
        old_values: { latitude: previousBranch.latitude, longitude: previousBranch.longitude },
        new_values: { latitude, longitude },
        result: "SUCCESS",
      });
      if (auditError) {
        const { data: rolledBackBranch, error: rollbackError } = await db.from("branches")
          .update({ latitude: previousBranch.latitude, longitude: previousBranch.longitude, updated_at: new Date().toISOString() })
          .eq("id", branchId)
          .eq("tenant_id", tenantId)
          .eq("business_id", businessId)
          .eq("updated_at", updatedBranch.updated_at)
          .select("id")
          .maybeSingle();
        if (rollbackError || !rolledBackBranch) {
          console.error("BRANCH_LOCATION_AUDIT_ROLLBACK_FAILED", { branchId, code: rollbackError?.code || "UNKNOWN" });
          return out(origin, { error: "BRANCH_LOCATION_AUDIT_FAILED_REVIEW_REQUIRED" }, 500);
        }
        return out(origin, { error: "BRANCH_LOCATION_AUDIT_FAILED_ROLLED_BACK" }, 500);
      }

      return out(origin, {
        success: true,
        branch: { id: updatedBranch.id, latitude: Number(updatedBranch.latitude), longitude: Number(updatedBranch.longitude) },
      });
    } catch (error) {
      console.error("business-branch-admin location action failed", error instanceof Error ? error.message : "UNKNOWN");
      return out(origin, { error: "BRANCH_LOCATION_OPERATION_FAILED" }, 500);
    }
  }
  if (action !== "CREATE") return out(origin, { error: "UNSUPPORTED_ACTION" }, 400);

  const tenantId = String(body.tenantId ?? "").trim();
  const businessId = String(body.businessId ?? "").trim();
  const name = String(body.name ?? "").trim();
  if (!tenantId || tenantId.length > 160 || !businessId || !name) {
    return out(origin, { error: "TENANT_BUSINESS_NAME_REQUIRED" }, 400);
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(businessId)) {
    return out(origin, { error: "INVALID_BUSINESS_ID" }, 400);
  }
  if (name.length < 2 || name.length > 200) return out(origin, { error: "INVALID_BRANCH_NAME" }, 400);

  const phone = body.phone == null || body.phone === "" ? null : String(body.phone).trim();
  const address = body.address == null || body.address === "" ? null : String(body.address).trim();
  if (phone && phone.length > 40) return out(origin, { error: "PHONE_TOO_LONG" }, 400);
  if (address && address.length > 600) return out(origin, { error: "ADDRESS_TOO_LONG" }, 400);

  const latitude = body.latitude == null || body.latitude === "" ? null : Number(body.latitude);
  const longitude = body.longitude == null || body.longitude === "" ? null : Number(body.longitude);
  if ((latitude === null) !== (longitude === null)) return out(origin, { error: "COORDINATES_MUST_BE_PAIRED" }, 400);
  if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
    return out(origin, { error: "INVALID_LATITUDE" }, 400);
  }
  if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
    return out(origin, { error: "INVALID_LONGITUDE" }, 400);
  }

  try {
    const [{ data: businessMemberships, error: businessMembershipError }, { data: platformMemberships, error: platformMembershipError }] =
      await Promise.all([
        db.from("user_memberships")
          .select("id,tenant_id,business_id,branch_id,role,status,permissions")
          .eq("user_id", user.id)
          .eq("tenant_id", tenantId)
          .eq("business_id", businessId)
          .is("branch_id", null)
          .eq("status", "ACTIVE")
          .in("role", ["OWNER", "BUSINESS_OWNER", "ADMIN", "MANAGER"])
          .limit(100),
        // Platform-root membership belongs to MNTY-PLATFORM and must be
        // evaluated independently of the tenant of the target business.
        db.from("user_memberships")
          .select("id,tenant_id,business_id,branch_id,role,status,permissions")
          .eq("user_id", user.id)
          .is("business_id", null)
          .is("branch_id", null)
          .eq("role", "SUPER_ADMIN")
          .eq("status", "ACTIVE")
          .limit(50),
      ]);

    if (businessMembershipError || platformMembershipError) {
      return out(origin, { error: "MEMBERSHIP_READ_FAILED" }, 500);
    }

    const hasBusinessWideAccess = (businessMemberships || []).some((membership: any) =>
      canCreateBusinessBranch(membership, { tenantId, businessId })
    );
    const hasPlatformRootAccess = (platformMemberships || []).some((membership: any) =>
      isPlatformRootMembership(membership)
    );
    if (!hasBusinessWideAccess && !hasPlatformRootAccess) {
      return out(origin, { error: "BUSINESS_BRANCH_MANAGEMENT_REQUIRED" }, 403);
    }

    const { data: business, error: businessError } = await db.from("businesses")
      .select("id,status,organization_id")
      .eq("id", businessId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (businessError) return out(origin, { error: "BUSINESS_READ_FAILED" }, 500);
    if (!business) return out(origin, { error: "BUSINESS_NOT_FOUND" }, 404);
    if (String(business.status || "").toUpperCase() !== "ACTIVE") {
      return out(origin, { error: "BUSINESS_NOT_ACTIVE" }, 409);
    }

    const businessOrganizationId = business.organization_id == null ? null : String(business.organization_id);
    const requestedOrganizationId = body.organizationId == null || body.organizationId === ""
      ? null
      : String(body.organizationId).trim();
    if (requestedOrganizationId && requestedOrganizationId !== businessOrganizationId) {
      return out(origin, { error: "ORGANIZATION_SCOPE_MISMATCH" }, 403);
    }

    const branchId = crypto.randomUUID();
    const branchCodeValue = branchCode(name);
    const { data: branch, error: insertError } = await db.from("branches").insert({
      id: branchId,
      tenant_id: tenantId,
      organization_id: businessOrganizationId,
      business_id: businessId,
      name,
      code: branchCodeValue,
      status: "ACTIVE",
      phone,
      address,
      latitude,
      longitude,
      settings: { source: "MNTY_PROVIDER_ONBOARDING" },
    }).select("id,tenant_id,organization_id,business_id,name,code,status,phone,address,latitude,longitude").single();

    if (insertError || !branch) {
      console.error("business-branch-admin create failed", { code: insertError?.code || "NO_ROW" });
      return out(origin, { error: "BRANCH_CREATE_FAILED" }, 500);
    }

    return out(origin, { success: true, branch }, 201);
  } catch (error) {
    console.error("business-branch-admin request failed", error instanceof Error ? error.message : "UNKNOWN");
    return out(origin, { error: "BRANCH_CREATE_FAILED" }, 500);
  }
});
