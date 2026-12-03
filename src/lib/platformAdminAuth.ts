export function isRegisteredPlatformAdminResult(result: unknown, error: unknown): boolean {
  return !error && result === true;
}
