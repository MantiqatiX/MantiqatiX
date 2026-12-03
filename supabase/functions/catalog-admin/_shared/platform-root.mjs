/**
 * A successful response from the authenticated registry RPC is the only
 * accepted proof of platform-root access. That RPC queries private.platform_admins
 * using auth.uid(); tenant membership rows and role labels are not authority.
 *
 * @param {unknown} result
 * @param {unknown} error
 */
export function isTrustedPlatformAdminRegistryResult(result, error) {
  return !error && Array.isArray(result);
}
