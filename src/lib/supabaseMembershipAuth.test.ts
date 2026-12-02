import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findActiveCustomerMembership } from './supabaseMembershipAuth';

const customer = {
  id: 'membership-customer-1',
  user_id: 'user-1',
  tenant_id: 'TENANT-1',
  role: 'CUSTOMER',
  status: 'ACTIVE',
  business_id: null,
  branch_id: null,
};

test('accepts exactly one active, unscoped customer membership for the same user', () => {
  assert.deepEqual(findActiveCustomerMembership([customer], 'user-1'), {
    ...customer,
    role: 'CUSTOMER',
    status: 'ACTIVE',
  });
});

test('rejects a membership that belongs to another user', () => {
  assert.equal(findActiveCustomerMembership([customer], 'user-2'), null);
});

test('rejects inactive or non-customer memberships', () => {
  assert.equal(findActiveCustomerMembership([{ ...customer, status: 'SUSPENDED' }], 'user-1'), null);
  assert.equal(findActiveCustomerMembership([{ ...customer, role: 'OWNER' }], 'user-1'), null);
});

test('rejects ambiguous multiple customer memberships', () => {
  assert.equal(findActiveCustomerMembership([customer, { ...customer, id: 'membership-customer-2' }], 'user-1'), null);
});

test('rejects customer membership that unexpectedly carries business or branch scope', () => {
  assert.equal(findActiveCustomerMembership([{ ...customer, business_id: 'business-1' }], 'user-1'), null);
  assert.equal(findActiveCustomerMembership([{ ...customer, branch_id: 'branch-1' }], 'user-1'), null);
});

test('rejects malformed membership collections', () => {
  assert.equal(findActiveCustomerMembership(null, 'user-1'), null);
  assert.equal(findActiveCustomerMembership([null, 'not-a-row'], 'user-1'), null);
});


import { findActiveMerchantMembership } from './supabaseMembershipAuth';

const merchant = {
  id: 'membership-merchant-1',
  user_id: 'user-1',
  tenant_id: 'TENANT-1',
  business_id: '11111111-1111-4111-8111-111111111111',
  branch_id: 'branch-1',
  role: 'MANAGER',
  status: 'ACTIVE',
};

test('accepts exactly one active business-scoped catalog membership', () => {
  assert.deepEqual(findActiveMerchantMembership([merchant], 'user-1'), {
    ...merchant,
    role: 'MANAGER',
    status: 'ACTIVE',
  });
});

test('rejects customer, inactive, unsupported and foreign-user memberships', () => {
  assert.equal(findActiveMerchantMembership([{ ...merchant, role: 'CUSTOMER' }], 'user-1'), null);
  assert.equal(findActiveMerchantMembership([{ ...merchant, status: 'SUSPENDED' }], 'user-1'), null);
  assert.equal(findActiveMerchantMembership([{ ...merchant, role: 'FINANCE' }], 'user-1'), null);
  assert.equal(findActiveMerchantMembership([merchant], 'user-2'), null);
});

test('rejects memberships with missing tenant or business scope', () => {
  assert.equal(findActiveMerchantMembership([{ ...merchant, tenant_id: '' }], 'user-1'), null);
  assert.equal(findActiveMerchantMembership([{ ...merchant, business_id: null }], 'user-1'), null);
});

test('rejects unbound OWNER membership without an explicit business scope', () => {
  assert.equal(findActiveMerchantMembership([{ ...merchant, role: 'OWNER', business_id: null, branch_id: null }], 'user-1'), null);
});

test('rejects accounts with more than one active business or branch assignment', () => {
  assert.equal(findActiveMerchantMembership([
    merchant,
    { ...merchant, id: 'membership-merchant-2', branch_id: 'branch-2' },
  ], 'user-1'), null);
  assert.equal(findActiveMerchantMembership([
    merchant,
    { ...merchant, id: 'membership-merchant-3', business_id: '22222222-2222-4222-8222-222222222222' },
  ], 'user-1'), null);
});

test('rejects malformed membership collections and blank branch scope', () => {
  assert.equal(findActiveMerchantMembership(null, 'user-1'), null);
  assert.equal(findActiveMerchantMembership([{ ...merchant, branch_id: '   ' }], 'user-1'), null);
});
