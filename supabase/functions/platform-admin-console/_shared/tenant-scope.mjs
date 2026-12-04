const NON_PRODUCTION_MARKER = /(^|[-_\s])(DEV|DEVELOPMENT|TEST|TESTING|QA|UAT|ISOLATION|DEMO|SANDBOX|STAGING|PREVIEW)([-_\s]|$)/i;
/** @param {unknown} value */
const asText = (value) => typeof value === "string" ? value.trim() : "";

/** @param {unknown} tenant */
export function isNonProductionTenant(tenant) {
  if (!tenant || typeof tenant !== "object" || Array.isArray(tenant)) return true;
  const record = /** @type {Record<string, unknown>} */ (tenant);
  const settingsValue = record.settings;
  if (settingsValue !== null && settingsValue !== undefined && (typeof settingsValue !== "object" || Array.isArray(settingsValue))) return true;
  const settings = settingsValue && typeof settingsValue === "object"
    ? /** @type {Record<string, unknown>} */ (settingsValue)
    : {};
  if (
    settings.synthetic_data_only === true ||
    settings.is_demo === true ||
    settings.is_test === true ||
    settings.is_preview === true ||
    settings.is_sandbox === true
  ) return true;
  const markers = [
    record.id, record.code, record.name, record.environment,
    settings.environment, settings.purpose,
  ].map(asText).filter(Boolean);
  return markers.some((value) =>
    NON_PRODUCTION_MARKER.test(value) || value.toLowerCase().includes("اختبار العزل")
  );
}


/** @param {unknown} tenantIds */
export function buildGlobalOrTenantScope(tenantIds) {
  if (
    !Array.isArray(tenantIds) ||
    tenantIds.length === 0 ||
    tenantIds.some((id) => typeof id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(id))
  ) throw new Error("INVALID_TENANT_SCOPE");
  return "tenant_id.is.null,tenant_id.in.(" + tenantIds.join(",") + ")";
}
