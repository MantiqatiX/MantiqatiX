const FINANCE_ROLES = new Set(["OWNER", "BUSINESS_OWNER", "ADMIN", "ACCOUNTANT", "FINANCE_MANAGER", "FINANCE"]);

export function canCreateMerchantSettlement({
  memberships,
  tenantId,
  businessId,
  beneficiaryType,
  beneficiaryId,
  businessActive,
}) {
  if (businessActive !== true) return false;
  if (!tenantId || !businessId || beneficiaryType !== "MERCHANT") return false;
  if (String(beneficiaryId || "") !== String(businessId)) return false;
  if (!Array.isArray(memberships)) return false;

  return memberships.some((membership) => {
    if (!membership || typeof membership !== "object") return false;
    return String(membership.status || "").toUpperCase() === "ACTIVE" &&
      String(membership.tenant_id || "") === String(tenantId) &&
      String(membership.business_id || "") === String(businessId) &&
      (membership.branch_id === null || membership.branch_id === undefined) &&
      FINANCE_ROLES.has(String(membership.role || "").toUpperCase());
  });
}
