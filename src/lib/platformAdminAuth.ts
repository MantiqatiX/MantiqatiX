/**
 * The deployed mnty_platform_admin_list_custom_roles() RPC checks private.platform_admins
 * against auth.uid() and raises PLATFORM_ADMIN_REQUIRED for non-root users.
 * A successful JSON array is the only accepted proof; role labels and browser data are ignored.
 */
export function isRegisteredPlatformAdminResult(result: unknown, error: unknown): boolean {
  return !error && Array.isArray(result);
}
