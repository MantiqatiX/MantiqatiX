/** @typedef {{ status?: unknown, role?: unknown, business_id?: unknown, branch_id?: unknown, permissions?: unknown }} Membership */

function asObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

/**
 * Only the active, globally scoped platform SUPER_ADMIN may use the developer assistant.
 * Generic ADMIN/OWNER roles and arbitrary admin flags do not grant platform access.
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
