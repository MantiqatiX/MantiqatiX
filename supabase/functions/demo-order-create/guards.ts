type Row = Record<string, unknown>;

const asRecord = (value: unknown): Row =>
  value && typeof value === "object" && !Array.isArray(value)
    ? value as Row
    : {};

/**
 * The DEMO customer order Edge Function calls a service-role-only RPC.
 * Require one exact active CUSTOMER membership before that privileged call.
 */
export function hasExactlyOneActiveDemoCustomerMembership(
  rows: unknown,
  userId: string,
  tenantId: string,
): boolean {
  if (!userId || !tenantId || !Array.isArray(rows) || rows.length !== 1) return false;
  const row = asRecord(rows[0]);
  return String(row.id || "").trim().length > 0
    && String(row.user_id || "") === userId
    && String(row.tenant_id || "") === tenantId
    && String(row.status || "").toUpperCase() === "ACTIVE"
    && String(row.role || "").toUpperCase() === "CUSTOMER"
    && row.business_id == null
    && row.branch_id == null;
}

/**
 * Only explicitly published, currently available, priced synthetic DEMO items
 * can be placed into a customer order. The database trigger remains the stock
 * authority and atomically reserves demo_stock under a row lock.
 */
export function isPubliclyOrderableDemoItem(
  item: unknown,
  scope: { tenantId: string; businessId: string; branchId: string },
): boolean {
  if (!scope.tenantId || !scope.businessId || !scope.branchId) return false;
  const row = asRecord(item);
  const metadata = asRecord(row.metadata);
  const publicMetadata = asRecord(metadata.catalog_public);
  return String(row.tenant_id || "") === scope.tenantId
    && String(row.business_id || "") === scope.businessId
    && String(row.branch_id || "") === scope.branchId
    && String(row.status || "").toUpperCase() === "ACTIVE"
    && metadata.environment === "DEMO"
    && metadata.synthetic_only === true
    && publicMetadata.is_available === true
    && publicMetadata.show_price === true;
}
