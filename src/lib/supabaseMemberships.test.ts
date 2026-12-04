import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSupabaseMembershipDisplayRoles,
  getSupabaseMembershipRoles,
  normalizeSupabaseMemberships,
} from './supabaseMemberships';

test('normalizes caller-scoped membership rows and preserves business/branch scope', () => {
  const memberships = normalizeSupabaseMemberships([
    {
      membership_id: ' member-1 ',
      tenant_id: ' tenant-1 ',
      organization_id: ' org-1 ',
      business_id: ' business-1 ',
      branch_id: ' branch-1 ',
      role: ' manager ',
      permissions: { ORDER_READ_ALL: true },
    },
  ]);

  assert.deepEqual(memberships, [{
    membershipId: 'member-1',
    tenantId: 'tenant-1',
    organizationId: 'org-1',
    businessId: 'business-1',
    branchId: 'branch-1',
    role: 'MANAGER',
    permissions: { ORDER_READ_ALL: true },
  }]);
});

test('rejects malformed rows and de-duplicates membership ids', () => {
  const memberships = normalizeSupabaseMemberships([
    null,
    'not-a-row',
    { membership_id: 'missing-tenant', role: 'OWNER' },
    { membership_id: 'missing-role', tenant_id: 'tenant-1' },
    { membership_id: 'm1', tenant_id: 'tenant-1', role: 'owner' },
    { membership_id: 'm1', tenant_id: 'tenant-2', role: 'ADMIN' },
  ]);

  assert.equal(memberships.length, 1);
  assert.equal(memberships[0].tenantId, 'tenant-1');
  assert.equal(memberships[0].role, 'OWNER');
});

test('does not treat non-object permissions as trusted permission flags', () => {
  const memberships = normalizeSupabaseMemberships([
    { membership_id: 'm1', tenant_id: 't1', role: 'STAFF', permissions: ['ADMIN'] },
  ]);

  assert.deepEqual(memberships[0].permissions, {});
});

test('returns unique, normalized role labels for display only', () => {
  const memberships = normalizeSupabaseMemberships([
    { membership_id: 'm1', tenant_id: 't1', role: 'owner' },
    { membership_id: 'm2', tenant_id: 't2', role: 'MANAGER' },
    { membership_id: 'm3', tenant_id: 't3', role: 'OWNER' },
  ]);

  assert.deepEqual(getSupabaseMembershipRoles(memberships), ['MANAGER', 'OWNER']);
  assert.deepEqual(normalizeSupabaseMemberships(null), []);
});

test('displays provider capability for a single canonical business-owner membership', () => {
  const memberships = normalizeSupabaseMemberships([
    {
      membership_id: 'provider-owner',
      tenant_id: 'tenant-1',
      business_id: 'business-1',
      role: 'BUSINESS_OWNER',
      permissions: {
        owner: true,
        service_provider: true,
        provider: true,
        provider_orders: true,
      },
    },
  ]);

  assert.deepEqual(getSupabaseMembershipDisplayRoles(memberships), ['BUSINESS_OWNER', 'SERVICE_PROVIDER']);
});

test('does not infer provider capability from a normal business-owner membership', () => {
  const memberships = normalizeSupabaseMemberships([
    {
      membership_id: 'business-owner',
      tenant_id: 'tenant-1',
      business_id: 'business-1',
      role: 'BUSINESS_OWNER',
      permissions: { owner: true },
    },
  ]);

  assert.deepEqual(getSupabaseMembershipDisplayRoles(memberships), ['BUSINESS_OWNER']);
});
