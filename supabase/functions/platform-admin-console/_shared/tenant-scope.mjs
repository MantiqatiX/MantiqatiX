const NON_PRODUCTION_MARKER = /(^|[-_\\s])(DEV|DEVELOPMENT|TEST|TESTING|QA|UAT|ISOLATION|DEMO|SANDBOX|STAGING|PREVIEW)([-_\\s]|$)/i;
const asText = (value) => typeof value === "string" ? value.trim() : "";

export function isNonProductionTenant(tenant) {
  if (!tenant || typeof tenant !== "object" || Array.isArray(tenant)) return true;
  const settings = tenant.settings && typeof tenant.settings === "object" && !Array.isArray(tenant.settings)
    ? tenant.settings
    : {};
  if (
    settings.synthetic_data_only === true ||
    settings.is_demo === true ||
    settings.is_test === true ||
    settings.is_preview === true ||
    settings.is_sandbox === true
  ) return true;
  const markers = [
    tenant.id, tenant.code, tenant.name, tenant.environment,
    settings.environment, settings.purpose,
  ].map(asText).filter(Boolean);
  return markers.some((value) =>
    NON_PRODUCTION_MARKER.test(value) || value.toLowerCase().includes("اختبار العزل")
  );
}
