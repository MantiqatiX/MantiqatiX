/** @typedef {{ status?: unknown, role?: unknown, business_id?: unknown, branch_id?: unknown, permissions?: unknown }} Membership */

/** @param {unknown} value @returns {Record<string, any>} */
function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

/**
 * Platform-wide catalog access requires the reserved root role with global
 * scope. Generic "admin" permission flags and tenant/business roles are not
 * sufficient to bypass business and branch scoping.
 * @param {Membership | null | undefined} membership
 */
export function isPlatformRootMembership(membership) {
  if (!membership || typeof membership !== "object") return false;
  if (String(membership.status || "").toUpperCase() !== "ACTIVE") return false;
  if (String(membership.role || "").trim().toUpperCase() !== "SUPER_ADMIN") return false;
  if (membership.business_id !== null && membership.business_id !== undefined && String(membership.business_id).trim() !== "") return false;
  if (membership.branch_id !== null && membership.branch_id !== undefined && String(membership.branch_id).trim() !== "") return false;

  const permissions = asObject(membership.permissions);
  return String(permissions.scope || "").toUpperCase() === "PLATFORM" && permissions.full_control === true;
}
