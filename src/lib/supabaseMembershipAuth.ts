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
