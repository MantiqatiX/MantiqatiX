/** @typedef {{ status?: unknown, tenant_id?: unknown, business_id?: unknown, branch_id?: unknown, role?: unknown, permissions?: unknown }} Membership */
/** @typedef {{ tenantId: string, businessId: string }} BusinessScope */

const BUSINESS_BRANCH_ROLES = new Set(["OWNER", "BUSINESS_OWNER", "ADMIN", "MANAGER"]);

const BUSINESS_BRANCH_LOCATION_ROLES = new Set(["OWNER", "BUSINESS_OWNER", "ADMIN"]);

/**
 * @returns {{ valid: false, error: string } | { valid: true, latitude: number, longitude: number }}
 */
export function validateBranchLocationCoordinates(latitudeValue, longitudeValue) {
  const isNumberOrString = (value) => typeof value === "number" || typeof value === "string";
  if (!isNumberOrString(latitudeValue) || !isNumberOrString(longitudeValue) ||
      (typeof latitudeValue === "string" && latitudeValue.trim() === "") ||
      (typeof longitudeValue === "string" && longitudeValue.trim() === "")) {
    return { valid: false, error: "BRANCH_COORDINATES_REQUIRED" };
  }

  const latitude = Number(latitudeValue);
  const longitude = Number(longitudeValue);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { valid: false, error: "INVALID_LATITUDE" };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { valid: false, error: "INVALID_LONGITUDE" };
  }
  return { valid: true, latitude, longitude };
}


/**
 * Editing a branch's public location is restricted to a business-wide owner/admin.
 * Branch-scoped users and managers cannot change the location used by public discovery.
 */
export function canUpdateBusinessBranchLocation(membership, { tenantId, businessId }) {
  if (!membership || typeof membership !== "object") return false;
  if (String(membership.status || "").toUpperCase() !== "ACTIVE") return false;
  if (String(membership.tenant_id || "") !== String(tenantId || "")) return false;
  if (membership.branch_id !== null && membership.branch_id !== undefined && String(membership.branch_id).trim() !== "") return false;

  const role = String(membership.role || "").trim().toUpperCase();
  if (!BUSINESS_BRANCH_LOCATION_ROLES.has(role)) return false;
  const membershipBusinessId = String(membership.business_id || "").trim();
  const matchesBusiness = membershipBusinessId === String(businessId || "");
  const isTenantWideOwner = role === "OWNER" && !membershipBusinessId;
  if (!matchesBusiness && !isTenantWideOwner) return false;
  if (explicitlyDenied(membership.permissions)) return false;
  return true;
}


/** @param {unknown} value @returns {Record<string, any>} */
function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

/** @param {unknown} permissions */
function explicitlyDenied(permissions) {
  const p = asObject(permissions);
  const modules = asObject(p.modules);
  const branchModule = modules.BRANCHES ?? modules.branches ?? p.branches;

  if (p.account_restricted === true || p.manage_branches === false || p.branches === false) return true;
  if (modules.BRANCHES === false || modules.branches === false) return true;

  if (branchModule && typeof branchModule === "object" && !Array.isArray(branchModule)) {
    if (branchModule.create === false || branchModule.manage === false) return true;
  }

  if (typeof branchModule === "string" && ["view", "read", "read_only", "readonly", "none", "disabled"].includes(branchModule.trim().toLowerCase())) {
    return true;
  }

  if (Array.isArray(branchModule) && !branchModule.some((item) => ["create", "manage", "*"].includes(String(item).toLowerCase()))) {
    return true;
  }

  return false;
}

/**
 * Branch creation is a business-wide operation. A membership restricted to a
 * single branch must never authorize creation of another branch.
 */
/** @param {Membership | null | undefined} membership @param {BusinessScope} scope */
export function canCreateBusinessBranch(membership, { tenantId, businessId }) {
  if (!membership || typeof membership !== "object") return false;
  if (String(membership.status || "").toUpperCase() !== "ACTIVE") return false;
  if (String(membership.tenant_id || "") !== String(tenantId || "")) return false;
  if (String(membership.business_id || "") !== String(businessId || "")) return false;
  if (membership.branch_id !== null && membership.branch_id !== undefined && String(membership.branch_id).trim() !== "") return false;

  const role = String(membership.role || "").trim().toUpperCase();
  if (!BUSINESS_BRANCH_ROLES.has(role)) return false;
  if (explicitlyDenied(membership.permissions)) return false;

  return true;
}

/**
 * Platform-root membership belongs to the platform tenant, not necessarily
 * the tenant of the business being administered. Keep its own business and
 * branch scopes empty, and require the explicit reserved root permission set.
 * @param {Membership | null | undefined} membership
 */
export function isPlatformRootMembership(membership) {
  if (!membership || typeof membership !== "object") return false;
  if (String(membership.status || "").toUpperCase() !== "ACTIVE") return false;
  if (!String(membership.tenant_id || "").trim()) return false;
  if (String(membership.role || "").trim().toUpperCase() !== "SUPER_ADMIN") return false;
  if (membership.business_id !== null && membership.business_id !== undefined && String(membership.business_id).trim() !== "") return false;
  if (membership.branch_id !== null && membership.branch_id !== undefined && String(membership.branch_id).trim() !== "") return false;

  const permissions = asObject(membership.permissions);
  return String(permissions.scope || "").toUpperCase() === "PLATFORM" && permissions.full_control === true;
}
