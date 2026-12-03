import test from 'node:test';
import assert from 'node:assert/strict';
import { isEmployeeManagementEnabled, normalizeBusinessEmployeeSnapshot } from './businessEmployeesClient';

const scope = { tenantId: 'tenant-1', businessId: 'business-1', branchId: 'branch-1' };

test('normalizes the scoped positions and employee rows', () => {
  const result = normalizeBusinessEmployeeSnapshot({
    positions: [{
      id: 'position-1', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-1',
      title: 'Cashier', description: '', department: 'Front desk', employment_type: 'FULL_TIME',
      is_hiring: false, is_active: true,
    }],
    employees: [{
      id: 'employee-1', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-1',
      user_id: 'auth-user-1', job_position_id: 'position-1', position_title: 'Cashier',
      full_name: 'Employee One', email: 'EMPLOYEE@example.com', phone: '+201000000000', status: 'INVITED',
    }],
  }, scope);
  assert.equal(result.positions.length, 1);
  assert.equal(result.positions[0].title, 'Cashier');
  assert.equal(result.employees.length, 1);
  assert.equal(result.employees[0].email, 'employee@example.com');
  assert.equal(result.employees[0].status, 'INVITED');
  assert.deepEqual(result.employees[0].permissionOverrides, {});
});

test('rejects rows from another tenant, business or branch', () => {
  const result = normalizeBusinessEmployeeSnapshot({
    positions: [
      { id: 'p1', tenant_id: 'other', business_id: 'business-1', branch_id: 'branch-1', title: 'Other tenant', employment_type: 'FULL_TIME' },
      { id: 'p2', tenant_id: 'tenant-1', business_id: 'other', branch_id: 'branch-1', title: 'Other business', employment_type: 'FULL_TIME' },
      { id: 'p3', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-2', title: 'Other branch', employment_type: 'FULL_TIME' },
    ],
    employees: [{ id: 'e1', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-2', job_position_id: 'p1', full_name: 'Other branch', email: 'other@example.com', status: 'ACTIVE' }],
  }, scope);
  assert.deepEqual(result, { positions: [], employees: [] });
});

test('drops malformed and duplicate ids without trusting role or permission properties', () => {
  const result = normalizeBusinessEmployeeSnapshot({
    positions: [
      { id: 'p1', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-1', title: 'Valid', employment_type: 'FULL_TIME' },
      { id: 'p1', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-1', title: 'Duplicate', employment_type: 'FULL_TIME' },
      { id: 'p2', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-1', title: '', employment_type: 'UNTRUSTED' },
    ],
    employees: [
      { id: 'e1', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-1', job_position_id: 'p1', full_name: 'Valid', email: 'valid@example.com', status: 'ACTIVE', role: 'SUPER_ADMIN', permissions: { all: true } },
      { id: 'e1', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-1', job_position_id: 'p1', full_name: 'Duplicate', email: 'duplicate@example.com', status: 'ACTIVE' },
      { id: 'e2', tenant_id: 'tenant-1', business_id: 'business-1', branch_id: 'branch-1', job_position_id: '', full_name: 'Bad row', email: 'bad@example.com', status: 'OWNER' },
    ],
  }, scope);
  assert.equal(result.positions.length, 1);
  assert.equal(result.employees.length, 1);
  assert.equal('role' in result.employees[0], false);
  assert.equal('permissions' in result.employees[0], false);
});

test('requires a scoped RPC response with both result arrays', () => {
  assert.throws(() => normalizeBusinessEmployeeSnapshot({ employees: [] }, scope), /INVALID_EMPLOYEE_SNAPSHOT/);
});


test('employee management feature flag fails closed for missing and non-exact values', () => {
  assert.equal(isEmployeeManagementEnabled(undefined), false);
  assert.equal(isEmployeeManagementEnabled(null), false);
  assert.equal(isEmployeeManagementEnabled(false), false);
  assert.equal(isEmployeeManagementEnabled('false'), false);
  assert.equal(isEmployeeManagementEnabled('TRUE'), false);
  assert.equal(isEmployeeManagementEnabled(' true '), false);
  assert.equal(isEmployeeManagementEnabled('true'), true);
});
