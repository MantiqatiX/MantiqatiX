/**
 * Resolve the one business explicitly bound to an authenticated merchant session.
 * Never fall back to the first available local business when scope is absent
 * or ambiguous.
 */
export function resolveExactBusinessScope<T extends { id: string }>(
  businesses: readonly T[] | null | undefined,
  businessId: string | null | undefined,
): T | null {
  const scopedId = typeof businessId === 'string' ? businessId.trim() : '';
  if (!scopedId || !Array.isArray(businesses)) return null;

  let match: T | null = null;
  let matches = 0;
  for (const business of businesses) {
    if (!business || typeof business.id !== 'string' || business.id.trim() !== scopedId) continue;
    matches += 1;
    match = business;
    if (matches > 1) return null;
  }
  return matches === 1 ? match : null;
}
