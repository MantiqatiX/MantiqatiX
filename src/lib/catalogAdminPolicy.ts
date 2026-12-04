export interface CatalogMutationScope {
  tenantId: string;
  businessId: string;
  canManageCatalog: boolean;
}

/**
 * Client-side fail-closed guard for owner catalog mutations.
 * This improves UX and catches incomplete workspace state; it is not an
 * authorization boundary. catalog-admin must independently verify the
 * authenticated user, membership, tenant, business and branch on every write.
 */
export function assertCatalogMutationScope(
  scope: CatalogMutationScope,
  itemId?: string,
): void {
  if (!scope.canManageCatalog) throw new Error('CATALOG_READ_ONLY');
  if (!scope.tenantId.trim() || !scope.businessId.trim()) {
    throw new Error('CATALOG_SCOPE_REQUIRED');
  }
  if (itemId !== undefined && !itemId.trim()) {
    throw new Error('INVALID_CATALOG_ITEM_ID');
  }
}
