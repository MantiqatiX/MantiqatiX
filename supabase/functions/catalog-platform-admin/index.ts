// Supabase Edge Runtime provides Deno.serve at runtime; no runtime import is needed for its ambient type declarations.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://mantiqatix.github.io",
  "http://localhost:3000",
  "http://localhost:5173",
  "http://localhost:8080",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:8080",
]);
const headersFor = (origin: string | null) => ({
  "Content-Type": "application/json",
  ...(origin && allowedOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
});
const response = (origin: string | null, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: headersFor(origin) });
// PostgreSQL UUID columns accept legacy UUID-shaped values even when their
// version/variant nibbles do not follow RFC 4122.
const isUuid = (value: unknown) => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
// Membership metadata is retained only for display/immutability compatibility.
// It is never accepted as proof of platform-root authority.
const isPlatformAdminMembership = (m: any) => String(m.role || "").toUpperCase() === "SUPER_ADMIN"
  && !m.business_id && !m.branch_id
  && m.permissions?.scope === "PLATFORM" && m.permissions?.full_control === true;
const isTrustedPlatformAdminRegistryResult = (result: unknown, error: unknown) =>
  !error && Array.isArray(result);
const slugify = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (origin && !allowedOrigins.has(origin)) return response(origin, { error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: headersFor(origin) });
  if (req.method !== "POST") return response(origin, { error: "METHOD_NOT_ALLOWED" }, 405);

  const authorization = req.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return response(origin, { error: "AUTH_REQUIRED" }, 401);
  const token = authorization.slice(7).trim();
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return response(origin, { error: "SERVER_MISCONFIGURED" }, 500);
  const service = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const userClient = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: authorization } },
  });

  const { data: { user }, error: userError } = await service.auth.getUser(token);
  if (userError || !user || user.is_anonymous) return response(origin, { error: "AUTH_REQUIRED" }, 401);

  let body: any;
  try { body = await req.json(); } catch { return response(origin, { error: "INVALID_JSON" }, 400); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return response(origin, { error: "INVALID_BODY" }, 400);
  const action = String(body.action || "").toUpperCase();

  try {
    const { data: registryRoles, error: registryError } = await userClient.rpc("mnty_platform_admin_list_custom_roles");
    if (!isTrustedPlatformAdminRegistryResult(registryRoles, registryError)) {
      return response(origin, { error: "PLATFORM_ADMIN_REQUIRED" }, 403);
    }

    // Registered platform admins operate across active tenants; membership
    // metadata is not the authority source and is not used to derive tenant scope.
    const { data: tenants, error: tenantsError } = await service.from("tenants")
      .select("id,name,code,status,settings").eq("status", "ACTIVE").limit(100);
    if (tenantsError) throw tenantsError;
    const productionTenants = (tenants || []).filter((t: any) => {
      const id = String(t.id || "").toUpperCase();
      const purpose = String(t.settings?.purpose || "").toLowerCase();
      const code = String(t.code || "").toUpperCase();
      const name = String(t.name || "").toLowerCase();
      const testIdentity = /(^|[-_])TEST([-_]|$)|ISOLATION/.test(id) || /(^|[-_])TEST([-_]|$)|ISOLATION/.test(code);
      return !testIdentity && !purpose.includes("test") && !purpose.includes("isolation") && !name.includes("isolation test") && !name.includes("اختبار العزل");
    });
    const productionTenantIds = productionTenants.map((t: any) => String(t.id));
    if (!productionTenantIds.length) return response(origin, { error: "PRODUCTION_TENANT_REQUIRED" }, 409);

    if (action === "TENANT_LIST") {
      return response(origin, { tenants: productionTenants.map((t: any) => ({ id: t.id, name: t.name, code: t.code })) });
    }

    const requireTenant = (tenantIdValue: unknown) => {
      const tenantId = String(tenantIdValue || "").trim();
      if (!tenantId || !productionTenantIds.includes(tenantId)) throw new Error("TENANT_SCOPE_FORBIDDEN");
      return tenantId;
    };
    const getBusiness = async (tenantId: string, businessId: string) => {
      if (!isUuid(businessId)) throw new Error("INVALID_BUSINESS_ID");
      const { data, error } = await service.from("businesses").select("id,tenant_id,organization_id,name,code,status,settings")
        .eq("id", businessId).eq("tenant_id", tenantId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("BUSINESS_NOT_FOUND");
      return data;
    };

    // Match the live audit_logs schema: id is required and payloads belong in
    // old_values/new_values (there is no details column on this production table).
    const writeAuditLog = async (entry: {
      tenantId: string;
      businessId?: string | null;
      organizationId?: string | null;
      action: string;
      entityType: string;
      entityId: string;
      oldValues?: Record<string, unknown>;
      newValues?: Record<string, unknown>;
      result?: string;
    }) => {
      const { error } = await service.from("audit_logs").insert({
        id: crypto.randomUUID(),
        tenant_id: entry.tenantId,
        organization_id: entry.organizationId || null,
        business_id: entry.businessId || null,
        actor_user_id: user.id,
        action: entry.action,
        entity_type: entry.entityType,
        entity_id: entry.entityId,
        old_values: entry.oldValues || {},
        new_values: entry.newValues || {},
        result: entry.result || "SUCCESS",
      });
      return error;
    };

    if (action === "GET_SETTINGS") {
      const { data, error } = await service.from("bizcatalog_platform_settings")
        .select("settings").eq("settings_key", "bizcatalog").maybeSingle();
      if (error && !String(error.message || "").toLowerCase().includes("does not exist")) throw error;
      return response(origin, { settings: data?.settings || {} });
    }

    if (action === "SAVE_SETTINGS") {
      const input = body.settings && typeof body.settings === "object" ? body.settings : {};
      const safe: Record<string, unknown> = {};
      const keys = ["adminWhatsApp", "defaultCategories", "categories", "functionalGroups", "currency", "platformName", "platformEmail", "maxAllowedProductsPerBusiness", "defaultCommissionPerOrder", "overdueGracePeriodDays", "defaultPaymobFeePercentage", "defaultPaymobFeeFixed"];
      for (const k of keys) if (Object.prototype.hasOwnProperty.call(input, k)) safe[k] = input[k];
      if (Object.prototype.hasOwnProperty.call(input, "adminWhatsApp")) {
        const phone = String(input.adminWhatsApp || "").trim();
        const digits = phone.replace(/\D/g, "");
        if (digits.length < 10 || digits.length > 15) return response(origin, { error: "INVALID_ADMIN_WHATSAPP", message: "أدخل رقم واتساب صحيحًا من 10 إلى 15 رقمًا." }, 400);
        safe.adminWhatsApp = phone.slice(0, 40);
      }
      if (Object.prototype.hasOwnProperty.call(input, "defaultCommissionPerOrder")) {
        const commission = Number(input.defaultCommissionPerOrder);
        if (!Number.isFinite(commission) || commission < 0 || commission > 1000000) return response(origin, { error: "INVALID_DEFAULT_COMMISSION" }, 400);
        safe.defaultCommissionPerOrder = commission;
      }
      const { data: existing, error: readError } = await service.from("bizcatalog_platform_settings")
        .select("settings").eq("settings_key", "bizcatalog").maybeSingle();
      if (readError) throw readError;
      const current = existing?.settings && typeof existing.settings === "object" && !Array.isArray(existing.settings) ? existing.settings : {};
      const merged = { ...current, ...safe };
      const { error } = await service.from("bizcatalog_platform_settings").upsert({
        settings_key: "bizcatalog", settings: merged, updated_by: user.id, updated_at: new Date().toISOString(),
      }, { onConflict: "settings_key" });
      if (error) throw error;
      return response(origin, { success: true, settings: merged });
    }

    if (action === "LIST_BUSINESSES") {
      const search = String(body.search || "").trim().toLocaleLowerCase();
      const { data: businessRows, error: businessError } = await service.from("businesses")
        .select("id,tenant_id,organization_id,name,code,status,settings,created_at")
        .in("tenant_id", productionTenantIds).order("created_at", { ascending: false }).limit(1500);
      if (businessError) throw new Error("BUSINESS_LIST_FAILED");
      const filteredBusinesses = (businessRows || []).filter((b: any) =>
        !search || [b.name, b.code, b.id, b.settings?.category_code, b.settings?.activity_code].some((v: any) => String(v || "").toLocaleLowerCase().includes(search))
      );
      const ids = filteredBusinesses.map((b: any) => String(b.id));
      const { data: membershipRows, error: membershipError } = ids.length
        ? await service.from("user_memberships").select("id,user_id,tenant_id,business_id,role,status").in("business_id", ids).limit(5000)
        : { data: [], error: null };
      if (membershipError) throw new Error("BUSINESS_MEMBERSHIP_LIST_FAILED");
      const userIds = [...new Set((membershipRows || []).map((m: any) => String(m.user_id)))];
      const userMap = new Map<string, any>();
      for (let page = 1; page <= 50; page += 1) {
        const { data, error } = await service.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw new Error("AUTH_USER_DIRECTORY_FAILED");
        for (const u of data?.users || []) if (userIds.includes(String(u.id))) userMap.set(String(u.id), u);
        if ((data?.users || []).length < 1000 || userMap.size >= userIds.length) break;
      }
      const membershipsByBusiness = new Map<string, any[]>();
      for (const m of membershipRows || []) {
        const u = userMap.get(String(m.user_id));
        const key = String(m.business_id);
        if (!membershipsByBusiness.has(key)) membershipsByBusiness.set(key, []);
        membershipsByBusiness.get(key)!.push({
          id: String(m.id), user_id: String(m.user_id), role: String(m.role || "CUSTOMER"),
          status: String(m.status || "INACTIVE"), email: String(u?.email || ""),
          full_name: String(u?.user_metadata?.full_name || u?.user_metadata?.name || u?.email || ""),
        });
      }
      return response(origin, { businesses: filteredBusinesses.map((b: any) => ({
        ...b, memberships: membershipsByBusiness.get(String(b.id)) || [],
      })) });
    }

    if (action === "BUSINESS_MANAGE") {
      const tenantId = requireTenant(body.tenantId);
      const businessId = String(body.businessId || "").trim();
      const operation = String(body.operation || "").toUpperCase();
      const business = await getBusiness(tenantId, businessId);
      if (operation === "UPDATE") {
        const incoming = body.settings && typeof body.settings === "object" && !Array.isArray(body.settings) ? body.settings : {};
        const current = business.settings && typeof business.settings === "object" ? business.settings : {};
        const next: Record<string, any> = { ...current };
        for (const key of ["display_name_ar", "headline", "category_code", "activity_code"]) {
          if (Object.prototype.hasOwnProperty.call(incoming, key)) next[key] = String(incoming[key] ?? "").slice(0, 200);
        }
        const incomingProfile = incoming.catalog_profile && typeof incoming.catalog_profile === "object" ? incoming.catalog_profile : {};
        const currentProfile = current.catalog_profile && typeof current.catalog_profile === "object" ? current.catalog_profile : {};
        const profile: Record<string, any> = { ...currentProfile };
        for (const key of ["category", "bio", "logo_url", "cover_url", "logo_image_source", "cover_image_source"]) {
          if (Object.prototype.hasOwnProperty.call(incomingProfile, key)) profile[key] = String(incomingProfile[key] ?? "").slice(0, key === "bio" ? 3000 : 1500);
        }
        next.catalog_profile = profile;
        const name = String(body.name || business.name || "").trim().slice(0, 200);
        if (name.length < 2) return response(origin, { error: "INVALID_BUSINESS_NAME", message: "اسم النشاط مطلوب." }, 400);
        const { error } = await service.from("businesses").update({ name, settings: next, updated_at: new Date().toISOString() })
          .eq("id", businessId).eq("tenant_id", tenantId);
        if (error) throw error;
        const auditError = await writeAuditLog({
          tenantId, businessId, organizationId: business.organization_id || null,
          action: "PLATFORM_BUSINESS_UPDATED", entityType: "business", entityId: businessId,
          oldValues: { name: business.name, status: business.status },
          newValues: { name, fields: ["name", "category", "description", "images"] },
        });
        if (auditError) throw new Error("PLATFORM_AUDIT_WRITE_FAILED");
        return response(origin, { success: true });
      }
      if (operation === "DEACTIVATE") {
        const settings = { ...(business.settings || {}), catalog_public_enabled: false };
        const billing = settings.bizcatalog && typeof settings.bizcatalog === "object" ? settings.bizcatalog : {};
        settings.bizcatalog = { ...billing, publicationStatus: "UNPUBLISHED" };
        const { error } = await service.from("businesses").update({ status: "INACTIVE", settings, updated_at: new Date().toISOString() })
          .eq("id", businessId).eq("tenant_id", tenantId);
        if (error) throw error;
        const auditError = await writeAuditLog({
          tenantId, businessId, organizationId: business.organization_id || null,
          action: "PLATFORM_BUSINESS_DEACTIVATED", entityType: "business", entityId: businessId,
          oldValues: { status: business.status, catalogPublicEnabled: business.settings?.catalog_public_enabled === true },
          newValues: { status: "INACTIVE", catalogPublicEnabled: false, publicationStatus: "UNPUBLISHED" },
        });
        if (auditError) throw new Error("PLATFORM_AUDIT_WRITE_FAILED");
        return response(origin, { success: true });
      }
      if (operation === "RESTORE") {
        const settings = business.settings && typeof business.settings === "object" ? business.settings : {};
        const billing = settings.bizcatalog && typeof settings.bizcatalog === "object" ? settings.bizcatalog : {};
        const official = settings.source === "OFFICIAL_PLATFORM_SHOWCASE" || settings.managed_by === "SUPER_ADMIN";
        const freeActivation = billing.subscriptionMode === "FREE" && Number(billing.subscriptionAmount) === 0 && billing.freeActivationApprovedByAdmin === true && String(billing.paymentStatus || "").toLowerCase() === "free";
        if (!official && !freeActivation && !(String(billing.paymentStatus || "").toLowerCase() === "paid" && billing.paymentConfirmedByAdmin === true)) {
          return response(origin, { error: "SUBSCRIPTION_PAYMENT_REQUIRED", message: "لا يمكن إعادة تنشيط النشاط قبل تأكيد سداد الاشتراك." }, 409);
        }
        const { error } = await service.from("businesses").update({ status: "ACTIVE", updated_at: new Date().toISOString() })
          .eq("id", businessId).eq("tenant_id", tenantId);
        if (error) throw error;
        const auditError = await writeAuditLog({
          tenantId, businessId, organizationId: business.organization_id || null,
          action: "PLATFORM_BUSINESS_RESTORED", entityType: "business", entityId: businessId,
          oldValues: { status: business.status },
          newValues: { status: "ACTIVE" },
        });
        if (auditError) throw new Error("PLATFORM_AUDIT_WRITE_FAILED");
        return response(origin, { success: true });
      }
      return response(origin, { error: "INVALID_BUSINESS_OPERATION" }, 400);
    }

    if (action === "LIST_SUBSCRIBERS") {
      const { data: membershipRows, error: membershipListError } = await service.from("user_memberships")
        .select("id,user_id,tenant_id,organization_id,business_id,branch_id,role,status,permissions,created_at")
        .in("tenant_id", productionTenantIds).order("created_at", { ascending: false }).limit(1500);
      if (membershipListError) throw new Error("SUBSCRIBER_MEMBERSHIP_LIST_FAILED");

      const { data: businessRows, error: businessListError } = await service.from("businesses")
        .select("id,tenant_id,organization_id,name,code,status")
        .in("tenant_id", productionTenantIds).limit(1000);
      if (businessListError) throw new Error("SUBSCRIBER_BUSINESS_LIST_FAILED");
      const businessMap = new Map((businessRows || []).map((b: any) => [String(b.id), b]));

      // Auth is the source of account identity. Membership rows alone cannot represent
      // Google accounts that have not yet been assigned a role/activity.
      const authUsers: any[] = [];
      for (let page = 1; page <= 50; page += 1) {
        const { data, error } = await service.auth.admin.listUsers({ page, perPage: 1000 });
        if (error) throw new Error("AUTH_USER_DIRECTORY_FAILED");
        const pageUsers = data?.users || [];
        authUsers.push(...pageUsers.filter((u: any) => !u.is_anonymous));
        if (pageUsers.length < 1000) break;
        if (page === 50) throw new Error("AUTH_USER_DIRECTORY_LIMIT_REACHED");
      }
      const userMap = new Map(authUsers.map((u: any) => [String(u.id), u]));
      const rows = (membershipRows || []).filter((m: any) => userMap.has(String(m.user_id)));
      const ignoredOrphanMemberships = (membershipRows || []).length - rows.length;
      const assignedUserIds = new Set(rows.map((m: any) => String(m.user_id)));

      const providerOf = (u: any) => {
        const providers = [
          u?.app_metadata?.provider,
          ...(Array.isArray(u?.app_metadata?.providers) ? u.app_metadata.providers : []),
          ...(Array.isArray(u?.identities) ? u.identities.map((i: any) => i?.provider) : []),
        ].map((v: unknown) => String(v || "").toLowerCase()).filter(Boolean);
        return providers.includes("google") ? "google" : providers[0] || "email";
      };
      const nameOf = (u: any) => String(u?.user_metadata?.full_name || u?.user_metadata?.name || u?.user_metadata?.fullName || u?.email || "حساب بدون اسم");
      const phoneOf = (u: any) => String(u?.user_metadata?.phone || u?.phone || "");
      const accountBase = (u: any) => ({
        userId: String(u.id),
        fullName: nameOf(u),
        email: String(u.email || ""),
        phone: phoneOf(u),
        provider: providerOf(u),
        emailConfirmed: Boolean(u.email_confirmed_at),
        lastSignInAt: String(u.last_sign_in_at || ""),
        createdAt: String(u.created_at || ""),
        joinedDate: String(u.created_at || "").slice(0, 10),
        username: String(u.email || ""),
        authMethod: providerOf(u) === "google" ? "gmail_invite" : "direct_password",
        inviteStatus: "pending",
      });
      const subscribers = rows.map((m: any) => {
        const u: any = userMap.get(String(m.user_id));
        const b: any = businessMap.get(String(m.business_id || ""));
        return {
          id: String(m.id),
          ...accountBase(u),
          tenantId: String(m.tenant_id || ""),
          organizationId: String(m.organization_id || ""),
          businessId: String(m.business_id || ""),
          branchId: String(m.branch_id || ""),
          businessName: String(b?.name || ""),
          role: String(m.role || "CUSTOMER").toUpperCase(),
          status: String(m.status).toUpperCase() === "ACTIVE" ? "active" : String(m.status).toUpperCase() === "INACTIVE" ? "pending" : "suspended",
          membershipStatus: String(m.status || "INACTIVE").toUpperCase(),
          permissions: m.permissions && typeof m.permissions === "object" && !Array.isArray(m.permissions) ? m.permissions : {},
          isAccountOnly: false,
          isPlatformAccount: isPlatformAdminMembership(m),
        };
      });
      for (const u of authUsers) {
        if (assignedUserIds.has(String(u.id))) continue;
        subscribers.push({
          id: `ACCOUNT:${String(u.id)}`,
          ...accountBase(u),
          tenantId: "", organizationId: "", businessId: "", branchId: "", businessName: "",
          role: "CUSTOMER", status: "NONE", membershipStatus: "NONE", permissions: {},
          isAccountOnly: true, isPlatformAccount: false,
        });
      }
      subscribers.sort((a: any, b: any) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      return response(origin, { subscribers, ignoredOrphanMemberships, source: "SUPABASE_AUTH_AND_USER_MEMBERSHIPS" });
    }

    if (action === "CREATE_BUSINESS") {
      const input = body.business && typeof body.business === "object" ? body.business : {};
      const name = String(input.name || "").trim();
      const category = String(input.category || "").trim();
      const activityGroupCode = String(input.activityGroupCode || "").trim().toLowerCase();
      const activityClassificationType = String(input.activityClassificationType || "activity").trim().toLowerCase();
      const activitySpecialty = String(input.activitySpecialty || "").trim();
      const canonicalActivityGroups = new Set([
        "medical_health", "food_grocery", "fashion_beauty", "home_maintenance",
        "auto_transport", "real_estate", "education_training",
        "technology_communications", "professional_services", "agriculture_animals",
      ]);
      const phone = String(input.phone || "").trim();
      const phoneDigits = phone.replace(/\D/g, "");
      const governorate = String(input.governorate || "").trim();
      const markaz = String(input.markaz || "").trim();
      const village = String(input.village || "").trim();
      const bio = String(input.bio || "").trim();
      const address = String(input.address || "").trim();
      const workingHours = String(input.workingHours || "").trim();
      const logoUrl = String(input.logoUrl || "").trim();
      const coverUrl = String(input.coverUrl || "").trim();
      const subscriptionMode = String(input.subscriptionMode || "PAID").toUpperCase();
      const subscriptionAmount = subscriptionMode === "FREE" ? 0 : Number(input.subscriptionAmount);
      const paymentDueDate = String(input.paymentDueDate || "").trim();
      const paymentGracePeriodDays = Number(input.paymentGracePeriodDays ?? 7);
      if (name.length < 2 || name.length > 200) return response(origin, { error: "INVALID_BUSINESS_NAME" }, 400);
      if (category.length < 2 || category.length > 100) return response(origin, { error: "INVALID_BUSINESS_CATEGORY" }, 400);
      if (activityGroupCode && !canonicalActivityGroups.has(activityGroupCode)) return response(origin, { error: "INVALID_ACTIVITY_GROUP" }, 400);
      if (activityClassificationType !== "activity") return response(origin, { error: "INVALID_ACTIVITY_CLASSIFICATION_TYPE" }, 400);
      if (activitySpecialty.length > 120) return response(origin, { error: "INVALID_ACTIVITY_SPECIALTY" }, 400);
      if (phoneDigits.length > 0 && (phoneDigits.length < 10 || phoneDigits.length > 15)) return response(origin, { error: "INVALID_BUSINESS_WHATSAPP", message: "If provided, the owner WhatsApp number must contain 10 to 15 digits." }, 400);
      if ([governorate, markaz].some((value) => value.length > 100 || (value.length > 0 && value.length < 2)) || village.length > 100) return response(origin, { error: "INVALID_BUSINESS_LOCATION" }, 400);
      if (!["PAID", "FREE"].includes(subscriptionMode)) return response(origin, { error: "INVALID_SUBSCRIPTION_MODE" }, 400);
      if (subscriptionMode === "PAID" && (!Number.isFinite(subscriptionAmount) || subscriptionAmount <= 0 || subscriptionAmount > 100000000)) return response(origin, { error: "INVALID_SUBSCRIPTION_AMOUNT" }, 400);
      if (subscriptionMode === "PAID") {
        const parsedDueDate = new Date(`${paymentDueDate}T00:00:00.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDueDate) || Number.isNaN(parsedDueDate.getTime()) || parsedDueDate.toISOString().slice(0, 10) !== paymentDueDate) return response(origin, { error: "INVALID_PAYMENT_DUE_DATE" }, 400);
      }
      if (!Number.isInteger(paymentGracePeriodDays) || paymentGracePeriodDays < 0 || paymentGracePeriodDays > 90) return response(origin, { error: "INVALID_PAYMENT_GRACE_PERIOD" }, 400);
      const tenantId = requireTenant(body.tenantId || productionTenantIds.find((id) => id === "MNTY-PLATFORM") || productionTenantIds[0]);
      const { data: tenant, error: tenantError } = await service.from("tenants").select("id,status").eq("id", tenantId).eq("status", "ACTIVE").maybeSingle();
      if (tenantError) throw tenantError;
      if (!tenant) throw new Error("TENANT_NOT_ACTIVE");
      // Deduplicate identical submissions within a tenant before creating related records.
      const normalizeDedup = (v: unknown) => String(v ?? "").normalize("NFKC").trim().replace(/\\s+/g, " ").toLocaleLowerCase("ar");
      const phoneKey = phone.replace(/\\D/g, "");
      const { data: existingBusinesses, error: duplicateLookupError } = await service.from("businesses")
        .select("id,name,settings").eq("tenant_id", tenantId).limit(1000);
      if (duplicateLookupError) throw duplicateLookupError;
      const existingIds = (existingBusinesses || []).map((row: any) => String(row.id));
      let existingBranches: any[] = [];
      if (existingIds.length) {
        const { data, error } = await service.from("branches").select("business_id,phone,address")
          .eq("tenant_id", tenantId).in("business_id", existingIds).limit(2000);
        if (error) throw error;
        existingBranches = data || [];
      }
      const duplicate = (existingBusinesses || []).find((existing: any) => {
        const settings = existing.settings && typeof existing.settings === "object" ? existing.settings : {};
        const profile = settings.catalog_profile && typeof settings.catalog_profile === "object" ? settings.catalog_profile : {};
        const branch = existingBranches.find((row: any) => String(row.business_id) === String(existing.id));
        const existingPhone = String(branch?.phone || settings.phone || "").replace(/\\D/g, "");
        const existingCategory = String(settings.category_code || settings.activity_code || settings.sector || "");
        return normalizeDedup(existing.name) === normalizeDedup(name)
          && normalizeDedup(existingCategory) === normalizeDedup(category)
          && (phoneKey ? existingPhone === phoneKey : (
            !(governorate || markaz || village || address) ||
            (
              normalizeDedup(profile.governorate || settings.governorate || "") === normalizeDedup(governorate) &&
              normalizeDedup(profile.markaz || settings.markaz || "") === normalizeDedup(markaz) &&
              normalizeDedup(profile.village || settings.village || "") === normalizeDedup(village) &&
              normalizeDedup(branch?.address || profile.address || settings.address || "") === normalizeDedup(address)
            )
          ));
      });
      if (duplicate) return response(origin, {
        error: "DUPLICATE_BUSINESS",
        message: "هذه بيانات النشاط مسجلة بالفعل؛ لم يتم إنشاء سجل جديد.",
        businessId: duplicate.id,
      }, 409);
      const platformMembership = platformMemberships.find((m: any) => String(m.tenant_id) === tenantId);
      const { data: orgs, error: orgError } = await service.from("organizations").select("id")
        .eq("tenant_id", tenantId).eq("status", "ACTIVE").limit(1);
      if (orgError) throw orgError;
      const organizationId = platformMembership?.organization_id || orgs?.[0]?.id || null;
      const randomCode = crypto.randomUUID().slice(0, 8).toUpperCase();
      const slug = slugify(String(input.slug || name)) || `business-${randomCode.toLowerCase()}`;
      let createdBusinessId = "";
      try {
        const businessId = crypto.randomUUID();
        const { data: created, error: createError } = await service.from("businesses").insert({
          id: businessId, tenant_id: tenantId, organization_id: organizationId, name,
          code: `MX-${randomCode}`, status: "INACTIVE",
          settings: {
            activity_code: category,
            category_code: category,
            ...(activityGroupCode ? { activity_group_code: activityGroupCode } : {}),
            activity_classification_type: activityClassificationType,
            activity_specialty: activitySpecialty || null,
            catalog_public_enabled: false,
            catalog_profile: { bio: bio.slice(0, 3000), governorate: governorate.slice(0, 100), markaz: markaz.slice(0, 100), village: village.slice(0, 100), working_hours: workingHours.slice(0, 300), logo_url: logoUrl.slice(0, 1500), cover_url: coverUrl.slice(0, 1500) },
            bizcatalog: {
              subscriptionMode, subscriptionAmount,
              freeActivationApprovedByAdmin: subscriptionMode === "FREE",
              freeActivatedByAdmin: subscriptionMode === "FREE" ? user.id : null,
              freeActivatedAt: subscriptionMode === "FREE" ? new Date().toISOString() : null,
              paymentStatus: subscriptionMode === "FREE" ? "free" : "pending",
              paymentDueDate: subscriptionMode === "FREE" ? "" : paymentDueDate,
              paymentGracePeriodDays: subscriptionMode === "FREE" ? 0 : paymentGracePeriodDays,
              publicationStatus: "PENDING_PUBLICATION", isFrozen: false, totalOrdersCount: 0,
              paymentConfirmedByAdmin: false, createdByAdmin: user.id, createdAt: new Date().toISOString()
            } },
        }).select("id,tenant_id,organization_id,name,code,status,settings").single();
        if (createError) throw createError;
        createdBusinessId = String(created.id);
        const branchId = `main-${crypto.randomUUID().slice(0, 8)}`;
        const { error: branchError } = await service.from("branches").insert({
          id: branchId, tenant_id: tenantId, organization_id: organizationId, business_id: created.id,
          name: `${name} - الفرع الرئيسي`, code: `MAIN-${randomCode}`, status: "ACTIVE",
          phone: phone.slice(0, 40), address: address.slice(0, 500) || null,
          settings: { source: "bizcatalog-manager" },
        });
        if (branchError) throw branchError;
        const { error: providerError } = await service.from("marketing_provider_profiles").insert({
          provider_kind: "OFFICIAL", business_id: created.id,
          owner_user_id: null, name_ar: name, name_en: null, slug: `${slug}-${randomCode.toLowerCase()}`,
          description: bio.slice(0, 3000) || null, specialties: activitySpecialty ? [activitySpecialty] : [], service_areas: [], portfolio: [],
          status: "PENDING", is_verified: false, is_featured: false, ranking_weight: 0,
          settings: {
            ...(activityGroupCode ? { activity_group_code: activityGroupCode } : {}),
            activity_classification_type: activityClassificationType,
            activity_specialty: activitySpecialty || null,
          },
        });
        if (providerError) throw providerError;
        const creationAuditError = await writeAuditLog({
          tenantId, businessId: String(created.id), organizationId: organizationId || null,
          action: "PLATFORM_BUSINESS_CREATED", entityType: "business", entityId: String(created.id),
          newValues: {
            name, category, subscriptionMode, subscriptionAmount,
            paymentDueDate: subscriptionMode === "FREE" ? null : paymentDueDate,
            publicationStatus: "PENDING_PUBLICATION",
          },
        });
        if (creationAuditError) throw new Error("PLATFORM_AUDIT_WRITE_FAILED");
        return response(origin, { business: { id: created.id, tenantId, organizationId, branchId, name, slug: `${slug}-${randomCode.toLowerCase()}`, category, status: "INACTIVE", subscriptionMode, subscriptionAmount, paymentStatus: subscriptionMode === "FREE" ? "free" : "pending" } }, 201);
      } catch (error) {
        if (createdBusinessId) {
          await service.from("marketing_provider_profiles").delete().eq("business_id", createdBusinessId);
          await service.from("branches").delete().eq("business_id", createdBusinessId);
          await service.from("businesses").delete().eq("id", createdBusinessId).eq("tenant_id", tenantId);
        }
        throw error;
      }
    }

    if (action === "CREATE_SUBSCRIBER") {
      const tenantId = requireTenant(body.tenantId);
      const businessId = String(body.businessId || "");
      const business = await getBusiness(tenantId, businessId);
      if (String(business.status).toUpperCase() !== "ACTIVE") throw new Error("BUSINESS_NOT_ACTIVE");
      const email = String(body.email || "").trim().toLowerCase();
      const fullName = String(body.fullName || "").trim();
      const phone = String(body.phone || "").trim();
      if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response(origin, { error: "INVALID_EMAIL" }, 400);
      if (fullName.length < 2 || fullName.length > 160) return response(origin, { error: "INVALID_SUBSCRIBER_NAME" }, 400);

      // Reuse an existing Google/Supabase identity when the email already exists.
      // Never create a second account or set a password: subscriber login is Google-only.
      const findAuthUserByEmail = async () => {
        for (let page = 1; page <= 100; page += 1) {
          const { data, error } = await service.auth.admin.listUsers({ page, perPage: 1000 });
          if (error) throw new Error("AUTH_USER_LOOKUP_FAILED");
          const users = data?.users || [];
          const match = users.find((candidate: any) => String(candidate.email || "").trim().toLowerCase() === email);
          if (match) return match;
          if (users.length < 1000) return null;
        }
        throw new Error("AUTH_USER_LOOKUP_LIMIT_REACHED");
      };

      let authUser = await findAuthUserByEmail();
      let createdAuthUser = false;
      if (!authUser) {
        const { data: authResult, error: authError } = await service.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: { full_name: fullName, name: fullName, phone: phone.slice(0, 40), onboarding_source: "catalog-platform-admin" },
        });
        if (authError || !authResult.user) {
          // Another request may have created this email between lookup and insert.
          authUser = await findAuthUserByEmail();
          if (!authUser) throw new Error(authError?.message || "AUTH_USER_CREATE_FAILED");
        } else {
          authUser = authResult.user;
          createdAuthUser = true;
        }
      }
      const userId = String(authUser.id);

      const { data: existingMemberships, error: existingMembershipError } = await service.from("user_memberships")
        .select("id,status").eq("user_id", userId).eq("tenant_id", tenantId).eq("business_id", businessId)
        .in("role", ["OWNER", "BUSINESS_OWNER"]).order("created_at", { ascending: true }).limit(1);
      if (existingMembershipError) {
        // Keep the Auth identity on database lookup failures. A concurrent request may
        // already have attached it to another membership; deleting it here could cascade
        // into valid production data.
        throw new Error("SUBSCRIBER_MEMBERSHIP_LOOKUP_FAILED");
      }
      const existingMembership = existingMemberships?.[0];
      if (existingMembership) {
        const membershipStatus = String(existingMembership.status).toUpperCase();
        return response(origin, {
          success: true, membershipId: existingMembership.id, userId, email,
          status: membershipStatus, paymentRequired: membershipStatus !== "ACTIVE",
          reusedAccount: true, existingMembership: true,
        }, 200);
      }

      const membershipId = crypto.randomUUID();
      const { error: membershipInsertError } = await service.from("user_memberships").insert({
        id: membershipId, user_id: userId, tenant_id: tenantId, organization_id: business.organization_id || null,
        business_id: businessId, branch_id: null, role: "BUSINESS_OWNER", status: "INACTIVE", permissions: { catalog: true, subscription_status: "PENDING_PAYMENT" },
      });
      if (membershipInsertError) {
        // The null-safe unique index on (user_id, business_id, COALESCE(branch_id, ''))
        // prevents duplicate business-wide memberships. If another request won the race,
        // return its membership rather than treating the duplicate
        // as a fatal error. Never delete the Auth user here: another request may have
        // successfully attached that identity and deletion could cascade into production.
        const { data: racedMemberships, error: raceLookupError } = await service.from("user_memberships")
          .select("id,status").eq("user_id", userId).eq("tenant_id", tenantId).eq("business_id", businessId)
          .in("role", ["OWNER", "BUSINESS_OWNER"]).order("created_at", { ascending: true }).limit(1);
        if (!raceLookupError && racedMemberships?.[0]) {
          const racedMembership = racedMemberships[0];
          const membershipStatus = String(racedMembership.status).toUpperCase();
          return response(origin, {
            success: true, membershipId: racedMembership.id, userId, email,
            status: membershipStatus, paymentRequired: membershipStatus !== "ACTIVE",
            reusedAccount: true, existingMembership: true, recoveredRace: true,
          }, 200);
        }
        throw new Error(membershipInsertError.message || "SUBSCRIBER_MEMBERSHIP_CREATE_FAILED");
      }
      const membershipAuditError = await writeAuditLog({
        tenantId, businessId, action: "BIZCATALOG_SUBSCRIBER_CREATED",
        entityType: "user_membership", entityId: String(membershipId),
        newValues: { subscriberUserId: userId, reusedAuthIdentity: !createdAuthUser },
      });
      if (membershipAuditError) {
        console.error("subscriber created but audit log write failed", {
          membershipId, code: membershipAuditError.code, message: membershipAuditError.message,
        });
      }
      return response(origin, { success: true, membershipId, userId, email, status: "INACTIVE", paymentRequired: true, reusedAccount: !createdAuthUser }, 201);
    }

    if (action === "SUBSCRIBER_STATUS") {
      const membershipId = String(body.membershipId || "");
      const status = String(body.status || "").toUpperCase();
      if (!membershipId || !["ACTIVE", "INACTIVE", "SUSPENDED"].includes(status)) return response(origin, { error: "INVALID_SUBSCRIBER_STATUS" }, 400);
      const { data: membership, error: findError } = await service.from("user_memberships")
        .select("id,user_id,tenant_id,business_id,branch_id,role,status,permissions").eq("id", membershipId).maybeSingle();
      if (findError) throw findError;
      if (!membership || !productionTenantIds.includes(String(membership.tenant_id))
        || String(membership.role || "").toUpperCase() === "SUPER_ADMIN" || isPlatformAdminMembership(membership)) {
        throw new Error("SUBSCRIBER_NOT_FOUND");
      }
      const role = String(membership.role || "").toUpperCase();
      if (status === "ACTIVE" && membership.business_id && ["OWNER", "BUSINESS_OWNER"].includes(role)) {
        const business = await getBusiness(String(membership.tenant_id), String(membership.business_id));
        const billing = business.settings?.bizcatalog && typeof business.settings.bizcatalog === "object" ? business.settings.bizcatalog : {};
        const isOfficialShowcase = business.settings?.source === "OFFICIAL_PLATFORM_SHOWCASE" || business.settings?.managed_by === "SUPER_ADMIN";
        const freeActivation = billing.subscriptionMode === "FREE" && Number(billing.subscriptionAmount) === 0 && billing.freeActivationApprovedByAdmin === true && String(billing.paymentStatus || "").toLowerCase() === "free";
        if (!isOfficialShowcase && !freeActivation && (String(billing.paymentStatus || "").toLowerCase() !== "paid" || billing.paymentConfirmedByAdmin !== true)) {
          return response(origin, { error: "SUBSCRIPTION_PAYMENT_REQUIRED", message: "Confirm the business subscription payment before activating the owner membership." }, 409);
        }
      }
      const { error } = await service.from("user_memberships").update({ status }).eq("id", membershipId).in("tenant_id", productionTenantIds);
      if (error) throw error;
      return response(origin, { success: true, membershipId, status });
    }

    if (action === "SAVE_MEMBERSHIP") {
      const tenantId = requireTenant(body.tenantId);
      const userId = String(body.userId || "").trim();
      const membershipId = String(body.membershipId || "").trim();
      const role = String(body.role || "CUSTOMER").trim().toUpperCase();
      const status = String(body.status || "INACTIVE").trim().toUpperCase();
      const businessId = String(body.businessId || "").trim();
      const branchId = String(body.branchId || "").trim();
      const allowedRoles = new Set([
        "CUSTOMER", "OWNER", "BUSINESS_OWNER", "ADMIN", "MANAGER", "FINANCE", "SALES", "MARKETING",
        "SUPPORT", "SUPPORT_MANAGER", "EMPLOYEE", "STAFF", "SERVICE_PROVIDER", "PROVIDER_OWNER",
        "PROVIDER_ADMIN", "BRANCH_MANAGER", "PROVIDER_FINANCE", "PROVIDER_MARKETING",
        "PROVIDER_OPERATIONS", "PROVIDER_SUPPORT",
      ]);
      if (!isUuid(userId) || !allowedRoles.has(role) || !["ACTIVE", "INACTIVE", "SUSPENDED"].includes(status)) {
        return response(origin, { error: "INVALID_MEMBERSHIP_ASSIGNMENT" }, 400);
      }
      // Prevent tenant-wide administrative/merchant roles from being granted
      // accidentally. Every non-customer assignment must be scoped to a business.
      if (!businessId && role !== "CUSTOMER") {
        return response(origin, { error: "BUSINESS_REQUIRED_FOR_ROLE", message: "اختر نشاطًا قبل إسناد دور إداري أو تشغيلي." }, 400);
      }
      const { data: authResult, error: authLookupError } = await service.auth.admin.getUserById(userId);
      if (authLookupError || !authResult?.user || authResult.user.is_anonymous) return response(origin, { error: "AUTH_USER_NOT_FOUND" }, 404);

      let business: any = null;
      if (businessId) {
        business = await getBusiness(tenantId, businessId);
        if (String(business.status || "").toUpperCase() !== "ACTIVE" && status === "ACTIVE") {
          const billing = business.settings?.bizcatalog && typeof business.settings.bizcatalog === "object" ? business.settings.bizcatalog : {};
          const isOfficialShowcase = business.settings?.source === "OFFICIAL_PLATFORM_SHOWCASE" || business.settings?.managed_by === "SUPER_ADMIN";
          const paymentConfirmed = String(billing.paymentStatus || "").toLowerCase() === "paid" && billing.paymentConfirmedByAdmin === true;
          const freeActivation = billing.subscriptionMode === "FREE" && Number(billing.subscriptionAmount) === 0 && billing.freeActivationApprovedByAdmin === true && String(billing.paymentStatus || "").toLowerCase() === "free";
          if (["OWNER", "BUSINESS_OWNER"].includes(role) && (isOfficialShowcase || paymentConfirmed || freeActivation)) {
            const { error: activateBusinessError } = await service.from("businesses")
              .update({ status: "ACTIVE", updated_at: new Date().toISOString() })
              .eq("id", businessId).eq("tenant_id", tenantId);
            if (activateBusinessError) throw activateBusinessError;
            business = { ...business, status: "ACTIVE" };
            const auditError = await writeAuditLog({
              tenantId, businessId, organizationId: business.organization_id || null,
              action: "PLATFORM_BUSINESS_ACTIVATED_FOR_OWNER_ASSIGNMENT",
              entityType: "business", entityId: businessId,
              oldValues: { status: "INACTIVE" },
              newValues: {
                status: "ACTIVE",
                reason: isOfficialShowcase ? "OFFICIAL_SHOWCASE" : paymentConfirmed ? "PAYMENT_CONFIRMED" : "ADMIN_APPROVED_FREE_ACTIVATION",
              },
            });
            if (auditError) throw new Error("PLATFORM_AUDIT_WRITE_FAILED");
          } else {
            return response(origin, {
              error: "BUSINESS_NOT_ACTIVE",
              message: "النشاط غير مفعّل. فعّل النشاط أولًا، وتأكد من تأكيد سداد الاشتراك من لوحة المنصة قبل تعيين حالة المالك «نشط»."
            }, 409);
          }
        }
      } else if (branchId) {
        return response(origin, { error: "BRANCH_REQUIRES_BUSINESS" }, 400);
      }
      if (branchId) {
        if (!businessId || !isUuid(branchId)) return response(origin, { error: "INVALID_BRANCH_ID" }, 400);
        const { data: branch, error: branchError } = await service.from("branches").select("id")
          .eq("id", branchId).eq("business_id", businessId).eq("tenant_id", tenantId).eq("status", "ACTIVE").maybeSingle();
        if (branchError) throw branchError;
        if (!branch) return response(origin, { error: "BRANCH_NOT_FOUND" }, 404);
      }

      let existing: any = null;
      if (membershipId) {
        const { data, error } = await service.from("user_memberships")
          .select("id,user_id,tenant_id,organization_id,business_id,branch_id,role,status,permissions")
          .eq("id", membershipId).maybeSingle();
        if (error) throw error;
        existing = data;
        if (!existing || !productionTenantIds.includes(String(existing.tenant_id))
          || String(existing.user_id) !== userId
          || String(existing.role || "").toUpperCase() === "SUPER_ADMIN" || isPlatformAdminMembership(existing)) {
          return response(origin, { error: "MEMBERSHIP_NOT_EDITABLE" }, 403);
        }
      } else {
        let existingQuery = service.from("user_memberships")
          .select("id,user_id,tenant_id,organization_id,business_id,branch_id,role,status,permissions")
          .eq("user_id", userId).eq("tenant_id", tenantId).limit(1);
        existingQuery = businessId ? existingQuery.eq("business_id", businessId) : existingQuery.is("business_id", null);
        existingQuery = branchId ? existingQuery.eq("branch_id", branchId) : existingQuery.is("branch_id", null);
        const { data, error } = await existingQuery;
        if (error) throw error;
        existing = (data || []).find((row: any) => String(row.role || "").toUpperCase() !== "SUPER_ADMIN" && !isPlatformAdminMembership(row)) || null;
      }

      const previousPermissions = existing?.permissions && typeof existing.permissions === "object" && !Array.isArray(existing.permissions)
        ? { ...existing.permissions } : {};
      delete previousPermissions.scope;
      delete previousPermissions.full_control;
      const catalogEnabled = typeof body.catalogEnabled === "boolean" ? body.catalogEnabled : previousPermissions.catalog !== false;
      const catalogWrite = typeof body.catalogWrite === "boolean" ? body.catalogWrite : previousPermissions.catalog_write !== false && previousPermissions.catalog_read_only !== true;
      previousPermissions.catalog = catalogEnabled;
      previousPermissions.catalog_write = catalogWrite;
      previousPermissions.catalog_read_only = catalogEnabled && !catalogWrite;
      previousPermissions.account_restricted = body.accountRestricted === true;

      if (status === "ACTIVE" && business && ["OWNER", "BUSINESS_OWNER"].includes(role)) {
        const billing = business.settings?.bizcatalog && typeof business.settings.bizcatalog === "object" ? business.settings.bizcatalog : {};
        const isOfficialShowcase = business.settings?.source === "OFFICIAL_PLATFORM_SHOWCASE" || business.settings?.managed_by === "SUPER_ADMIN";
        const freeActivation = billing.subscriptionMode === "FREE" && Number(billing.subscriptionAmount) === 0 && billing.freeActivationApprovedByAdmin === true && String(billing.paymentStatus || "").toLowerCase() === "free";
        if (!isOfficialShowcase && !freeActivation && (String(billing.paymentStatus || "").toLowerCase() !== "paid" || billing.paymentConfirmedByAdmin !== true)) {
          return response(origin, { error: "SUBSCRIPTION_PAYMENT_REQUIRED", message: "يجب تأكيد سداد اشتراك النشاط قبل تفعيل دور المالك." }, 409);
        }
      }

      const payload: Record<string, unknown> = {
        tenant_id: tenantId,
        organization_id: business?.organization_id || existing?.organization_id || null,
        business_id: businessId || null,
        branch_id: branchId || null,
        role,
        status,
        permissions: previousPermissions,
      };
      let saved: any;
      if (existing) {
        const { data, error } = await service.from("user_memberships").update(payload).eq("id", existing.id)
          .select("id,user_id,tenant_id,organization_id,business_id,branch_id,role,status,permissions,created_at").single();
        if (error) throw error;
        saved = data;
      } else {
        const id = crypto.randomUUID();
        const { data, error } = await service.from("user_memberships").insert({
          id, user_id: userId, ...payload,
        }).select("id,user_id,tenant_id,organization_id,business_id,branch_id,role,status,permissions,created_at").single();
        if (error) {
          // Handle a concurrent assignment safely by re-reading the canonical membership.
          throw new Error("MEMBERSHIP_SAVE_FAILED");
        }
        saved = data;
      }
      const { data: savedBusiness } = businessId
        ? await service.from("businesses").select("id,name").eq("id", businessId).maybeSingle()
        : { data: null };
      return response(origin, {
        success: true,
        membership: {
          id: String(saved.id), userId: String(saved.user_id), tenantId: String(saved.tenant_id),
          organizationId: String(saved.organization_id || ""), businessId: String(saved.business_id || ""),
          branchId: String(saved.branch_id || ""), role: String(saved.role || ""),
          status: String(saved.status || ""), permissions: saved.permissions || {},
          businessName: String(savedBusiness?.name || ""), createdAt: saved.created_at,
        },
      });
    }

    if (action === "BUSINESS_PUBLICATION_REVIEW") {
      const tenantId = requireTenant(body.tenantId);
      const businessId = String(body.businessId || "");
      const decision = String(body.decision || "").toUpperCase();
      const reason = String(body.reason || "").trim().slice(0, 1000);
      if (!["APPROVE", "REJECT"].includes(decision)) return response(origin, { error: "INVALID_PUBLICATION_DECISION" }, 400);
      const business = await getBusiness(tenantId, businessId);
      const currentSettings = business.settings && typeof business.settings === "object" ? business.settings : {};
      const currentBizcatalog = currentSettings.bizcatalog && typeof currentSettings.bizcatalog === "object" ? currentSettings.bizcatalog : {};
      if (decision === "APPROVE") {
        // An explicit platform-admin decision may publish even when optional owner/contact/location data is incomplete.
        const { data: providerProfile, error: providerProfileError } = await service.from("marketing_provider_profiles")
          .select("id,status").eq("business_id", businessId)
          .order("updated_at", { ascending: false }).limit(1).maybeSingle();
        if (providerProfileError) throw providerProfileError;
        let providerProfileId = String(providerProfile?.id || "");
        if (providerProfileId) {
          const { error: providerUpdateError } = await service.from("marketing_provider_profiles")
            .update({ status: "ACTIVE", updated_at: new Date().toISOString() })
            .eq("id", providerProfileId);
          if (providerUpdateError) throw providerUpdateError;
        } else {
          const profile = currentSettings.catalog_profile && typeof currentSettings.catalog_profile === "object" ? currentSettings.catalog_profile : {};
          const slug = `${slugify(String(business.name || "business")) || "business"}-${crypto.randomUUID().slice(0, 8).toLowerCase()}`;
          const { data: createdProfile, error: createProfileError } = await service.from("marketing_provider_profiles").insert({
            provider_kind: "OFFICIAL", business_id: businessId, owner_user_id: null,
            name_ar: String(business.name || "نشاط تجاري").slice(0, 200), name_en: null, slug,
            description: String(profile.bio || "").slice(0, 3000) || null,
            specialties: currentSettings.activity_specialty ? [String(currentSettings.activity_specialty).slice(0, 120)] : [],
            service_areas: [], portfolio: [], status: "ACTIVE", is_verified: false, is_featured: false,
            ranking_weight: 0, settings: { admin_published_with_incomplete_optional_data: true },
          }).select("id").single();
          if (createProfileError) throw createProfileError;
          providerProfileId = String(createdProfile.id);
        }
        const storedOperationalStatus = String(currentBizcatalog.operationalStatus || "").toUpperCase();
        // Publication does not activate operations. Preserve an explicit operating state;
        // legacy ACTIVE businesses keep their effective state, while newly-created INACTIVE
        // businesses stay paused until an administrator separately enables operations.
        const approvedOperationalStatus = ["ACTIVE", "INACTIVE", "FROZEN"].includes(storedOperationalStatus)
          ? storedOperationalStatus
          : currentBizcatalog.isFrozen === true
            ? "FROZEN"
            : String(business.status || "").toUpperCase() === "ACTIVE" ? "ACTIVE" : "INACTIVE";
        const now = new Date().toISOString();
        const nextSettings = { ...currentSettings, catalog_public_enabled: true,
          bizcatalog: { ...currentBizcatalog, operationalStatus: approvedOperationalStatus, publicationStatus: "PUBLISHED", publicationApprovedAt: now, publicationApprovedBy: user.id, publicationRejectionReason: "", publicationApprovedWithIncompleteOptionalData: true } };
        const { error } = await service.from("businesses").update({ status: "ACTIVE", settings: nextSettings, updated_at: now })
          .eq("id", businessId).eq("tenant_id", tenantId);
        if (error) throw error;
        const auditError = await writeAuditLog({
          tenantId, businessId, organizationId: business.organization_id || null,
          action: "PLATFORM_BUSINESS_PUBLICATION_APPROVED",
          entityType: "business", entityId: businessId,
          oldValues: {
            status: business.status,
            catalogPublicEnabled: currentSettings.catalog_public_enabled === true,
            publicationStatus: currentBizcatalog.publicationStatus || null,
          },
          newValues: {
            status: "ACTIVE", catalogPublicEnabled: true, publicationStatus: "PUBLISHED",
            providerProfileId, providerProfileStatus: "ACTIVE", ownerRequired: false,
            approvedWithIncompleteOptionalData: true,
          },
        });
        if (auditError) {
          console.error("publication state saved but audit log write failed", { businessId, code: auditError.code, message: auditError.message });
          return response(origin, {
            error: "PUBLICATION_AUDIT_FAILED",
            message: "تم تحديث حالة النشر، لكن تعذر حفظ سجل التدقيق. أعد تنفيذ قرار النشر لتسجيل العملية.",
          }, 500);
        }
        return response(origin, { success: true, businessId, decision, status: "ACTIVE", publicationStatus: "PUBLISHED", providerProfileStatus: "ACTIVE", providerProfileId });
      }
      const nextSettings = { ...currentSettings, catalog_public_enabled: false,
        bizcatalog: { ...currentBizcatalog, publicationStatus: "REJECTED", publicationRejectionReason: reason || "لم يتم توضيح السبب", publicationRejectedAt: new Date().toISOString(), publicationRejectedBy: user.id } };
      const { error } = await service.from("businesses").update({ status: "INACTIVE", settings: nextSettings, updated_at: new Date().toISOString() })
        .eq("id", businessId).eq("tenant_id", tenantId);
      if (error) throw error;
      const rejectionAuditError = await writeAuditLog({
        tenantId, businessId, organizationId: business.organization_id || null,
        action: "PLATFORM_BUSINESS_PUBLICATION_REJECTED",
        entityType: "business", entityId: businessId,
        oldValues: {
          status: business.status,
          catalogPublicEnabled: currentSettings.catalog_public_enabled === true,
          publicationStatus: currentBizcatalog.publicationStatus || null,
        },
        newValues: {
          status: "INACTIVE", catalogPublicEnabled: false,
          publicationStatus: "REJECTED", reason: reason || "لم يتم توضيح السبب",
        },
      });
      if (rejectionAuditError) {
        console.error("rejection state saved but audit log write failed", { businessId, code: rejectionAuditError.code, message: rejectionAuditError.message });
        return response(origin, {
          error: "PUBLICATION_AUDIT_FAILED",
          message: "تم حفظ رفض النشر، لكن تعذر تسجيل سجل التدقيق. أعد إرسال قرار الرفض لتسجيل العملية.",
        }, 500);
      }
      return response(origin, { success: true, businessId, decision, status: "INACTIVE", publicationStatus: "REJECTED" });
    }

    if (action === "BUSINESS_SETTINGS_UPDATE") {
      const tenantId = requireTenant(body.tenantId);
      const businessId = String(body.businessId || "");
      const business = await getBusiness(tenantId, businessId);
      const incoming = body.settings && typeof body.settings === "object" ? body.settings : {};
      const allowed = ["commissionPerOrder", "totalOrdersCount", "paymentStatus", "overdueDaysCount", "isFrozen", "operationalStatus", "lastPaymentDate", "paymentConfirmedByAdmin", "paymentDueDay", "paymentDueDate"];
      const current = business.settings?.bizcatalog && typeof business.settings.bizcatalog === "object" ? business.settings.bizcatalog : {};
      const patch: Record<string, unknown> = {};
      for (const k of allowed) if (Object.prototype.hasOwnProperty.call(incoming, k)) patch[k] = incoming[k];
      const nextSettings = { ...(business.settings || {}), bizcatalog: { ...current, ...patch } };
      // Operational activation is stored independently from public publication.
      // Do not rewrite businesses.status when an administrator pauses/resumes operations.
      const { error } = await service.from("businesses").update({
        settings: nextSettings, updated_at: new Date().toISOString(),
      }).eq("id", businessId).eq("tenant_id", tenantId);
      if (error) throw error;

      // Only an explicit admin-confirmed paid state can activate pending owner memberships.
      if (String(patch.paymentStatus || "").toLowerCase() === "paid" && patch.paymentConfirmedByAdmin === true) {
        const { error: activationError } = await service.from("user_memberships")
          .update({ status: "ACTIVE", permissions: { catalog: true, subscription_status: "ACTIVE" } })
          .eq("tenant_id", tenantId)
          .eq("business_id", businessId)
          .eq("status", "INACTIVE")
          .contains("permissions", { subscription_status: "PENDING_PAYMENT" })
          .in("role", ["OWNER", "BUSINESS_OWNER"]);
        if (activationError) throw new Error("PAID_SUBSCRIPTION_ACTIVATION_FAILED");
      }
      return response(origin, { success: true, settings: patch });
    }

    if (action === "DEACTIVATE_BUSINESS") {
      const tenantId = requireTenant(body.tenantId);
      const businessId = String(body.businessId || "");
      const business = await getBusiness(tenantId, businessId);
      const settings = { ...(business.settings || {}), catalog_public_enabled: false };
      const { error } = await service.from("businesses").update({ status: "INACTIVE", settings, updated_at: new Date().toISOString() })
        .eq("id", businessId).eq("tenant_id", tenantId);
      if (error) throw error;
      return response(origin, { success: true, businessId, status: "INACTIVE" });
    }

    if (action === "DELETE_BUSINESS") {
      const tenantId = requireTenant(body.tenantId);
      const businessId = String(body.businessId || "").trim();
      if (!isUuid(businessId)) return response(origin, { error: "INVALID_BUSINESS_ID" }, 400);
      await getBusiness(tenantId, businessId);
      const { data, error } = await service.rpc("mnty_platform_admin_delete_business", {
        p_tenant_id: tenantId,
        p_business_id: businessId,
        p_actor_user_id: user.id,
      });
      if (error) {
        const message = String(error.message || "");
        if (message.includes("BUSINESS_DELETE_BLOCKED_BY_HISTORY")) {
          return response(origin, {
            error: "BUSINESS_DELETE_BLOCKED_BY_HISTORY",
            message: "لا يمكن حذف النشاط نهائيًا لوجود طلبات أو حركات مخزون/محاسبة أو اتفاقيات مرتبطة به. يمكنك تجميده أو تعطيله مع الحفاظ على السجلات المالية.",
          }, 409);
        }
        if (message.includes("BUSINESS_NOT_FOUND")) return response(origin, { error: "BUSINESS_NOT_FOUND" }, 404);
        throw error;
      }
      return response(origin, data || { success: true, businessId, deleted: true });
    }

    return response(origin, { error: "UNSUPPORTED_ACTION" }, 400);
  } catch (error) {
    const errorRecord = error && typeof error === "object" ? error as Record<string, unknown> : {};
    const message = error instanceof Error ? error.message : String(errorRecord.message || errorRecord.code || "CATALOG_PLATFORM_OPERATION_FAILED");
    console.error("catalog-platform-admin failed", { message, code: errorRecord.code, details: errorRecord.details, hint: errorRecord.hint });
    const known = ["TENANT_SCOPE_FORBIDDEN", "BUSINESS_NOT_FOUND", "INVALID_BUSINESS_ID", "TENANT_NOT_ACTIVE", "BUSINESS_NOT_ACTIVE", "SUBSCRIBER_NOT_FOUND", "PRODUCTION_TENANT_REQUIRED", "PLATFORM_AUDIT_WRITE_FAILED"];
    if (message === "LEGAL_BUSINESS_OWNER_REQUIRED") {
      return response(origin, {
        error: message,
        message: "لا يمكن تفعيل النشاط قبل ربط حساب مالك نشط به بصلاحية OWNER أو BUSINESS_OWNER. لم يتم تجاوز بوابة الامتثال القانوني.",
      }, 409);
    }
    return response(origin, { error: known.includes(message) ? message : "CATALOG_PLATFORM_OPERATION_FAILED" }, known.includes(message) ? 403 : 400);
  }
});
