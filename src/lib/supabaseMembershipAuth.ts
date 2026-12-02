export interface MembershipRecord {
  id: string;
  user_id: string;
  tenant_id: string;
  role: string;
  status: string;
  business_id?: string | null;
  branch_id?: string | null;
}

/**
 * Resolve one low-privilege customer membership for the signed-in Supabase user.
 * Ambiguous, scoped, inactive, or foreign memberships fail closed.
 */
export function findActiveCustomerMembership(
  rows: unknown,
  userId: string
): MembershipRecord | null {
  if (!userId || !Array.isArray(rows)) return null;

  const activeCustomerRows = rows.filter((value): value is Record<string, unknown> =>
    Boolean(value) && typeof value === 'object' && !Array.isArray(value)
  ).filter((row) =>
    String(row.user_id || '') === userId &&
    String(row.status || '').toUpperCase() === 'ACTIVE' &&
    String(row.role || '').toUpperCase() === 'CUSTOMER'
  );

  if (activeCustomerRows.length !== 1) return null;
  const row = activeCustomerRows[0];
  const id = String(row.id || '').trim();
  const tenantId = String(row.tenant_id || '').trim();
  if (!id || !tenantId || row.business_id != null || row.branch_id != null) return null;

  return {
    id,
    user_id: userId,
    tenant_id: tenantId,
    role: 'CUSTOMER',
    status: 'ACTIVE',
    business_id: null,
    branch_id: null,
  };
}


const MERCHANT_CATALOG_READ_ROLES = new Set([
  'OWNER',
  'BUSINESS_OWNER',
  'ADMIN',
  'MANAGER',
  'EMPLOYEE',
  'STAFF',
  'SERVICE_PROVIDER',
  'PROVIDER_OWNER',
  'PROVIDER_ADMIN',
  'BRANCH_MANAGER',
]);

export interface MerchantMembershipRecord extends MembershipRecord {
  business_id: string;
  branch_id: string | null;
}

/**
 * Resolve a single business-scoped catalog membership for a Supabase user.
 * This helper does not grant a UI role; the server Edge Function must still
 * authorize every private read and write. Multiple active business/branch
 * memberships intentionally fail closed until the user can select a scope.
 */
export function findActiveMerchantMembership(
  rows: unknown,
  userId: string
): MerchantMembershipRecord | null {
  if (!userId || !Array.isArray(rows)) return null;

  const activeMerchantRows = rows.filter((value): value is Record<string, unknown> =>
    Boolean(value) && typeof value === 'object' && !Array.isArray(value)
  ).filter((row) =>
    String(row.user_id || '') === userId &&
    String(row.status || '').toUpperCase() === 'ACTIVE' &&
    MERCHANT_CATALOG_READ_ROLES.has(String(row.role || '').toUpperCase())
  );

  // Do not silently choose one business or branch when the account is assigned
  // to multiple active workspaces. A future explicit workspace picker can do so.
  if (activeMerchantRows.length !== 1) return null;

  const row = activeMerchantRows[0];
  const id = String(row.id || '').trim();
  const tenantId = String(row.tenant_id || '').trim();
  const businessId = String(row.business_id || '').trim();
  const role = String(row.role || '').trim().toUpperCase();
  const branchId = row.branch_id == null ? null : String(row.branch_id).trim();

  if (
    !id ||
    !tenantId ||
    !businessId ||
    !MERCHANT_CATALOG_READ_ROLES.has(role) ||
    (row.branch_id != null && !branchId)
  ) {
    return null;
  }

  return {
    id,
    user_id: userId,
    tenant_id: tenantId,
    business_id: businessId,
    branch_id: branchId,
    role,
    status: 'ACTIVE',
  };
}
