/**
 * Platform-only actions must be gated by a role assigned by the application
 * authentication flow. Supabase identity alone is not an administrative role.
 * @param {unknown} role
 * @returns {boolean}
 */
export function isPlatformAdminRole(role) {
  const normalized = String(role ?? "").trim().toLowerCase();
  return normalized === "admin" || normalized === "super_admin";
}
