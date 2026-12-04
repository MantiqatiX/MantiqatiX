import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { matchEmployeeInvitation, selectCurrentEmployeeLegalDocuments } from "./_shared/employee-legal-onboarding.ts";

const allowedOrigins = new Set(
  (Deno.env.get("EMPLOYEE_LEGAL_ALLOWED_ORIGINS") ?? "")
    .split(",").map((value) => value.trim()).filter(Boolean),
);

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

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const headers = corsHeaders(origin);
  if (!headers) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405, headers);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization?.startsWith("Bearer ")) return json({ error: "AUTH_REQUIRED" }, 401, headers);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500, headers);

    const db = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await db.auth.getUser(authorization.slice(7));
    const user = authData.user;
    const email = user?.email?.trim().toLowerCase() ?? "";
    if (authError || !user || user.is_anonymous || !email || !user.email_confirmed_at) {
      return json({ error: "CONFIRMED_AUTH_EMAIL_REQUIRED" }, 401, headers);
    }

    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 16384) {
      return json({ error: "REQUEST_TOO_LARGE" }, 413, headers);
    }
    const body = await req.json();
    const action = String(body.action ?? "list").trim().toLowerCase();
    if (!["list", "accept"].includes(action)) return json({ error: "UNKNOWN_ACTION" }, 400, headers);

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
    const { data: businessRows, error: businessError } = await db
      .from("businesses")
      .select("id,settings")
      .in("id", businessIds);
    if (businessError) throw businessError;
    const businessSectors = (businessRows ?? []).map((row) => {
      const settings = row.settings && typeof row.settings === "object" ? row.settings as Record<string, unknown> : {};
      return typeof settings.sector === "string" ? settings.sector.trim().toUpperCase() : "";
    }).filter(Boolean);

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

    const { data: consents, error: consentsError } = await db
      .from("user_consents")
      .select("user_id,document_id,document_version_id,consent_status,content_hash")
      .eq("user_id", user.id);
    if (consentsError) throw consentsError;

    const currentDocuments = selectCurrentEmployeeLegalDocuments({
      requirements, documents, versions, consents, userId: user.id, businessSectors,
    });
    const blockedRequirements = (requirements ?? [])
      .filter((requirement) => !currentDocuments.some((item) =>
        item.action_key === String(requirement.action_key).toUpperCase() &&
        item.document.document_type === requirement.document_type
      ))
      .map((requirement) => String(requirement.document_type));

    if (action === "list") {
      return json({
        success: true,
        eligible: true,
        pending: currentDocuments.filter((item) => !item.accepted),
        blockedRequirements,
      }, 200, headers);
    }

    const documentId = String(body.documentId ?? "").trim();
    const versionId = String(body.documentVersionId ?? "").trim();
    const selected = currentDocuments.find((item) =>
      String(item.document.id) === documentId && String(item.version.id) === versionId
    );
    if (!selected) return json({ error: "LEGAL_VERSION_NOT_CURRENT_OR_REQUIRED" }, 409, headers);
    if (selected.accepted) return json({ success: true, alreadyAccepted: true }, 200, headers);

    const deviceInfo = body.deviceInfo && typeof body.deviceInfo === "object" && !Array.isArray(body.deviceInfo)
      ? body.deviceInfo : {};
    if (JSON.stringify(deviceInfo).length > 2048) {
      return json({ error: "DEVICE_INFO_TOO_LARGE" }, 413, headers);
    }
    const sessionId = typeof body.sessionId === "string" ? body.sessionId.slice(0, 128) : null;
    const { data: consent, error: consentError } = await db.rpc("record_legal_consent_backend", {
      p_user_id: user.id,
      p_document_id: documentId,
      p_document_version_id: versionId,
      p_account_type: "EMPLOYEE",
      p_agreement_id: null,
      p_ip_address: req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || null,
      p_user_agent: req.headers.get("user-agent") || null,
      p_device_info: deviceInfo,
      p_session_id: sessionId,
      p_source: "EMPLOYEE_ONBOARDING",
      p_consent_status: "ACCEPTED",
    });
    if (consentError) throw consentError;
    return json({ success: true, result: consent }, 200, headers);
  } catch (error) {
    const message = error instanceof Error ? error.message : "EMPLOYEE_LEGAL_ONBOARDING_FAILED";
    return json({ error: message }, 400, headers);
  }
});
