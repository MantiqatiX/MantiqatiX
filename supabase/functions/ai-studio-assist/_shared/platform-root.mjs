/**
 * The deployed mnty_platform_admin_list_custom_roles() RPC checks private.platform_admins
 * against auth.uid() and raises PLATFORM_ADMIN_REQUIRED for non-root users.
 * Accept only a successful JSON-array response from that RPC; do not infer root access
 * from role labels or client-provided membership fields.
 */
export function isTrustedPlatformAdminRegistryResult(result, error) {
  return !error && Array.isArray(result);
}
