/**
 * Accept only the literal boolean returned by mnty_is_registered_platform_admin().
 * This registry-only RPC checks private.platform_admins using auth.uid().
 */
export function isTrustedPlatformAdminBooleanResult(result, error) {
  return !error && result === true;
}
