import type { SupabaseWorkspaceMembership } from '../types';

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as UnknownRecord
    : null;
}

function readRequiredText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readOptionalText(value: unknown): string | undefined {
  const text = readRequiredText(value);
  return text || undefined;
}

/**
 * Normalize the caller-scoped rows returned by public.mnty_active_membership.
 * The RPC filters by auth.uid(); values are still treated as untrusted UI data.
 */
export function normalizeSupabaseMemberships(value: unknown): SupabaseWorkspaceMembership[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const memberships: SupabaseWorkspaceMembership[] = [];

  for (const item of value) {
    const row = asRecord(item);
    if (!row) continue;

    const membershipId = readRequiredText(row.membership_id);
    const tenantId = readRequiredText(row.tenant_id);
    const role = readRequiredText(row.role).toUpperCase();
    if (!membershipId || !tenantId || !role || seen.has(membershipId)) continue;
    seen.add(membershipId);

    const rawPermissions = asRecord(row.permissions);
    memberships.push({
      membershipId,
      tenantId,
      organizationId: readOptionalText(row.organization_id),
      businessId: readOptionalText(row.business_id),
      branchId: readOptionalText(row.branch_id),
      role,
      permissions: rawPermissions ? { ...rawPermissions } : {},
    });
  }

  return memberships;
}

export function getSupabaseMembershipRoles(
  memberships: SupabaseWorkspaceMembership[]
): string[] {
  return Array.from(new Set(memberships.map((membership) => membership.role))).sort();
}

/**
 * Returns display-only role labels. Provider capability is derived from the
 * verified server-returned permission object; it is never used to authorize writes.
 */
export function getSupabaseMembershipDisplayRoles(
  memberships: SupabaseWorkspaceMembership[]
): string[] {
  const roles = new Set(getSupabaseMembershipRoles(memberships));
  if (memberships.some(isSupabaseProviderOwnerMembership)) roles.add('SERVICE_PROVIDER');
  return Array.from(roles).sort();
}

export function isSupabaseProviderOwnerMembership(
  membership: SupabaseWorkspaceMembership
): boolean {
  return membership.role.toUpperCase() === 'BUSINESS_OWNER'
    && membership.permissions.service_provider === true;
}
