import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { matchEmployeeInvitation, selectCurrentEmployeeLegalDocuments } from "./_shared/employee-legal-onboarding.ts";

const allowedOrigins = new Set(
  (Deno.env.get("EMPLOYEE_LEGAL_ALLOWED_ORIGINS") ?? "")
    .split(",").map((value) => value.trim()).filter(Boolean),
);

const safeConsentErrors = new Set([
  "LEGAL_AUTH_REQUIRED",
  "LEGAL_CONSENT_ONLY_ACCEPTED",
  "LEGAL_DOCUMENT_NOT_PUBLISHED",
  "LEGAL_DOCUMENT_AUDIENCE_MISMATCH",
  "LEGAL_VERSION_NOT_PUBLISHED",
  "LEGAL_VERSION_NOT_EFFECTIVE",
  "LEGAL_AUDIENCE_NOT_ALLOWED",
  "EMPLOYEE_LEGAL_SCOPE_REQUIRED",
  "CONFIRMED_AUTH_EMAIL_REQUIRED",
  "EMPLOYEE_INVITATION_NOT_ELIGIBLE",
  "LEGAL_REQUIREMENT_AUDIENCE_MISMATCH",
  "LEGAL_DOCUMENT_AUDIENCE_MISMATCH",
  "LEGAL_VERSION_NOT_CURRENT_OR_INTEGRITY_INVALID",
  "LEGAL_VERSION_NOT_CURRENT_OR_INTEGRITY_INVALID",
  "LEGAL_VERSION_NOT_CURRENT",
  "LEGAL_VERSION_NOT_CURRENT_OR_REQUIRED",
  "EMPLOYEE_LEGAL_METADATA_TOO_LARGE",
]);

function corsHeaders(origin: string | null): Record<string, string> | null {
  if (origin && !allowedOrigins.has(origin)) return null;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: Record<string, unknown>, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
}

function firstForwardedIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("cf-connecting-ip")?.trim() || null;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const headers = corsHeaders(origin);
  if (!headers) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405, headers);

  try {
    const authorization = req.headers.get("Authorization");
    const bearer = authorization?.match(/^Bearer\s+(.+)$/i);
    if (!bearer?.[1]) return json({ error: "AUTH_REQUIRED" }, 401, headers);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500, headers);
    }

    const db = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await db.auth.getUser(bearer[1]);
    const user = authData.user;
    const email = user?.email?.trim().toLowerCase() ?? "";
    if (authError || !user || user.is_anonymous || !email || !user.email_confirmed_at) {
      return json({ error: "CONFIRMED_AUTH_EMAIL_REQUIRED" }, 401, headers);
    }

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > 16384) {
      return json({ error: "REQUEST_TOO_LARGE" }, 413, headers);
    }

    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      return json({ error: "INVALID_REQUEST_BODY" }, 400, headers);
    }
    if (parsedBody === null || typeof parsedBody !== "object" || Array.isArray(parsedBody)) {
      return json({ error: "INVALID_REQUEST_BODY" }, 400, headers);
    }

    const body = parsedBody as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action.trim().toLowerCase() : "list";
    if (!["list", "accept"].includes(action)) {
      return json({ error: "UNKNOWN_ACTION" }, 400, headers);
    }

    // An invitation is the eligibility proof before an EMPLOYEE membership exists.
    // Never trust a user ID supplied by the browser.
    const { data: employeeRows, error: employeeError } = await db
      .from("business_employees")
      .select("id,business_id,user_id,status,email")
      .eq("email", email)
      .in("status", ["INVITED", "ACTIVE"]);
    if (employeeError) throw employeeError;
    const eligibleRows = matchEmployeeInvitation(employeeRows, user.id, email);
    if (eligibleRows.length === 0) {
      return json({ success: true, eligible: false, pending: [], blockedRequirements: [] }, 200, headers);
    }

    const businessIds = [...new Set(eligibleRows.map((row) => String(row.business_id ?? "")).filter(Boolean))];
    if (businessIds.length === 0) {
      return json({ error: "EMPLOYEE_BUSINESS_SCOPE_REQUIRED" }, 409, headers);
    }

    const { data: businessRows, error: businessError } = await db
      .from("businesses")
      .select("id,settings")
      .in("id", businessIds);
    if (businessError) throw businessError;
    const businessById = new Map((businessRows ?? []).map((row) => [String(row.id), row]));
    if (businessIds.some((businessId) => !businessById.has(businessId))) {
      return json({ error: "EMPLOYEE_BUSINESS_SCOPE_UNAVAILABLE" }, 409, headers);
    }

    const businessContexts = businessIds.map((businessId) => {
      const row = businessById.get(businessId);
      const settings = row?.settings && typeof row.settings === "object"
        ? row.settings as Record<string, unknown>
        : {};
      return {
        businessId,
        sectorCode: typeof settings.sector === "string" ? settings.sector.trim().toUpperCase() : "",
      };
    });

    const { data: requirements, error: requirementsError } = await db
      .from("legal_requirements")
      .select("action_key,document_type,target_audience,required,enabled,business_scoped")
      .eq("action_key", "EMPLOYEE_ACTIVATION")
      .eq("required", true)
      .eq("enabled", true);
    if (requirementsError) throw requirementsError;

    const documentTypes = [...new Set((requirements ?? []).map((row) => String(row.document_type ?? "")).filter(Boolean))];
    if (documentTypes.length === 0) {
      return json({ success: true, eligible: true, pending: [], blockedRequirements: [] }, 200, headers);
    }

    const { data: documents, error: documentsError } = await db
      .from("legal_documents")
      .select("id,document_type,title,status,target_audience,sector_codes,requires_reconsent")
      .in("document_type", documentTypes)
      .eq("status", "PUBLISHED");
    if (documentsError) throw documentsError;
    const documentIds = (documents ?? []).map((row) => row.id);

    const { data: versions, error: versionsError } = documentIds.length
      ? await db.from("legal_document_versions")
          .select("id,document_id,version_number,status,content,content_hash,effective_at,published_at")
          .in("document_id", documentIds)
          .eq("status", "PUBLISHED")
      : { data: [], error: null };
    if (versionsError) throw versionsError;

    let consents: Record<string, unknown>[] = [];
    if (documentIds.length > 0) {
      const { data: consentRows, error: consentsError } = await db
        .from("user_consents")
        .select("user_id,document_id,document_version_id,consent_status,content_hash")
        .eq("user_id", user.id)
        .in("document_id", documentIds);
      if (consentsError) throw consentsError;
      consents = consentRows ?? [];
    }

    const currentDocuments = selectCurrentEmployeeLegalDocuments({
      requirements, documents, versions, consents, userId: user.id, businessContexts,
    });

    const blockedRequirementTypes = new Set<string>();
    for (const requirement of requirements ?? []) {
      const actionKey = String(requirement.action_key ?? "").toUpperCase();
      const documentType = String(requirement.document_type ?? "");
      const missingForAnyBusiness = businessContexts.some((context) =>
        !currentDocuments.some((item) =>
          item.businessId === context.businessId &&
          item.action_key === actionKey &&
          item.document.document_type === requirement.document_type
        )
      );
      if (missingForAnyBusiness) blockedRequirementTypes.add(documentType);
    }
    const blockedRequirements = [...blockedRequirementTypes];

    if (action === "list") {
      const pendingByVersion = new Map<string, Record<string, unknown>>();
      for (const item of currentDocuments) {
        if (item.accepted) continue;
        const key = String(item.document.id) + ":" + String(item.version.id);
        if (pendingByVersion.has(key)) continue;
        pendingByVersion.set(key, {
          action_key: item.action_key,
          required: item.required,
          enabled: item.enabled,
          accepted: item.accepted,
          document: item.document,
          version: item.version,
        });
      }
      return json({
        success: true,
        eligible: true,
        pending: [...pendingByVersion.values()],
        blockedRequirements,
      }, 200, headers);
    }

    if (blockedRequirements.length > 0) {
      return json({ error: "LEGAL_DOCUMENT_NOT_PUBLISHED" }, 409, headers);
    }

    const documentId = typeof body.documentId === "string" ? body.documentId.trim() : "";
    const versionId = typeof body.documentVersionId === "string" ? body.documentVersionId.trim() : "";
    const selected = currentDocuments.find((item) =>
      String(item.document.id) === documentId && String(item.version.id) === versionId
    );
    if (!selected) return json({ error: "LEGAL_VERSION_NOT_CURRENT_OR_REQUIRED" }, 409, headers);
    if (selected.accepted) return json({ success: true, alreadyAccepted: true }, 200, headers);

    const deviceInfo = body.deviceInfo && typeof body.deviceInfo === "object" && !Array.isArray(body.deviceInfo)
      ? body.deviceInfo : {};
    if (new TextEncoder().encode(JSON.stringify(deviceInfo)).byteLength > 2048) {
      return json({ error: "DEVICE_INFO_TOO_LARGE" }, 413, headers);
    }
    const sessionId = typeof body.sessionId === "string" ? body.sessionId.slice(0, 128) : null;
    const { data: consent, error: consentError } = await db.rpc("record_employee_legal_consent_idempotent", {
      p_user_id: user.id,
      p_business_id: selected.businessId,
      p_document_id: documentId,
      p_document_version_id: versionId,
      p_ip_address: firstForwardedIp(req),
      p_user_agent: req.headers.get("user-agent") || null,
      p_device_info: deviceInfo,
      p_session_id: sessionId,
    });
    if (consentError) throw consentError;
    return json({ success: true, result: consent }, 200, headers);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const safeCode = [...safeConsentErrors].find((candidate) =>
      message === candidate || message.startsWith(candidate + ":")
    );
    if (safeCode) return json({ error: safeCode }, 409, headers);
    console.error("employee-legal-onboarding request failed", error instanceof Error ? error.name : "unknown");
    return json({ error: "EMPLOYEE_LEGAL_ONBOARDING_FAILED" }, 500, headers);
  }
});
