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
