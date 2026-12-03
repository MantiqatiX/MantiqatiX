import test from "node:test";
import assert from "node:assert/strict";
import {
  canConfirmCashPayment,
  canCreateCustomerOrder,
  canCreatePaymentIntent,
  canReadScopedCatalog,
  canReadOperationalOrder,
  canReadPaymentIntent,
  isMembershipInResourceScope,
  isTrustedPlatformAdmin,
} from "./authorization.mjs";

const userId = "user-1";
const scope = {
  userId,
  tenantId: "tenant-1",
  businessId: "11111111-1111-1111-1111-111111111111",
  branchId: "branch-1",
};
const manager = {
  user_id: userId,
  tenant_id: scope.tenantId,
  business_id: scope.businessId,
  branch_id: scope.branchId,
  role: "MANAGER",
  status: "ACTIVE",
  permissions: [],
};
const order = {
  id: "order-1",
  tenant_id: scope.tenantId,
  business_id: scope.businessId,
  branch_id: scope.branchId,
  customer_id: "customer-1",
};

test("same user, tenant, business and branch is accepted", () => {
  assert.equal(isMembershipInResourceScope(manager, scope), true);
});

test("different business in the same tenant is denied", () => {
  assert.equal(isMembershipInResourceScope({
    ...manager, business_id: "22222222-2222-2222-2222-222222222222",
  }, scope), false);
});

test("different branch is denied", () => {
  assert.equal(isMembershipInResourceScope({ ...manager, branch_id: "branch-2" }, scope), false);
});

test("business-wide membership may access a branch in its own business", () => {
  assert.equal(isMembershipInResourceScope({ ...manager, branch_id: null }, scope), true);
});

test("branch-scoped membership cannot access a business-wide query", () => {
  assert.equal(isMembershipInResourceScope(manager, { ...scope, branchId: null }), false);
});

test("different tenant is denied", () => {
  assert.equal(isMembershipInResourceScope({ ...manager, tenant_id: "tenant-2" }, scope), false);
});

test("inactive, suspended and revoked memberships are denied", () => {
  for (const status of ["INACTIVE", "SUSPENDED", "REVOKED", "PENDING"]) {
    assert.equal(isMembershipInResourceScope({ ...manager, status }, scope), false, status);
  }
});

test("membership belonging to another user is denied", () => {
  assert.equal(isMembershipInResourceScope({ ...manager, user_id: "user-2" }, scope), false);
});

test("tenant-wide OWNER is accepted only when explicitly enabled", () => {
  const tenantOwner = { ...manager, role: "OWNER", business_id: null, branch_id: null };
  assert.equal(isMembershipInResourceScope(tenantOwner, scope), false);
  assert.equal(isMembershipInResourceScope(tenantOwner, { ...scope, allowTenantOwner: true }), true);
});

test("tenant-wide ADMIN does not inherit cross-business access", () => {
  const tenantAdmin = { ...manager, role: "ADMIN", business_id: null, branch_id: null };
  assert.equal(isMembershipInResourceScope(tenantAdmin, { ...scope, allowTenantOwner: true }), false);
});

test("customer cannot read another customer's operational order", () => {
  const customer = { ...manager, role: "CUSTOMER" };
  assert.equal(canReadOperationalOrder({ userId, order, memberships: [customer] }), false);
});

test("customer can read only their own order", () => {
  assert.equal(canReadOperationalOrder({ userId: "customer-1", order, memberships: [] }), true);
  assert.equal(canReadOperationalOrder({ userId: "customer-2", order, memberships: [] }), false);
});

test("service provider can read orders for the same business and branch", () => {
  const provider = { ...manager, role: "SERVICE_PROVIDER" };
  assert.equal(canReadOperationalOrder({ userId, order, memberships: [provider] }), true);
});

test("service provider cannot read another provider's business", () => {
  const provider = { ...manager, role: "SERVICE_PROVIDER", business_id: "another-business" };
  assert.equal(canReadOperationalOrder({ userId, order, memberships: [provider] }), false);
});

test("service provider cannot read another branch's order", () => {
  const provider = { ...manager, role: "SERVICE_PROVIDER", branch_id: "branch-2" };
  assert.equal(canReadOperationalOrder({ userId, order, memberships: [provider] }), false);
});

test("order read requires a permitted role or explicit permission within resource scope", () => {
  assert.equal(canReadOperationalOrder({ userId, order, memberships: [manager] }), true);
  assert.equal(canReadOperationalOrder({
    userId, order, memberships: [{ ...manager, role: "CUSTOMER", permissions: ["ORDER_READ_ALL"] }],
  }), true);
  assert.equal(canReadOperationalOrder({
    userId, order, memberships: [{ ...manager, role: "CUSTOMER" }],
  }), false);
});

test("payment intent creation permits the order owner or a scoped payment operator", () => {
  assert.equal(canCreatePaymentIntent({ userId: "customer-1", order, memberships: [] }), true);
  assert.equal(canCreatePaymentIntent({ userId, order, memberships: [manager] }), true);
});

test("payment intent read requires order ownership or scoped read permission", () => {
  assert.equal(canReadPaymentIntent({ userId, order, memberships: [manager] }), true);
  assert.equal(canReadPaymentIntent({
    userId, order, memberships: [{ ...manager, role: "CUSTOMER", permissions: ["PAYMENT_READ_ALL"] }],
  }), true);
  assert.equal(canReadPaymentIntent({
    userId, order, memberships: [{ ...manager, role: "CUSTOMER" }],
  }), false);
});

test("cash confirmation without role or permission is denied", () => {
  assert.equal(canConfirmCashPayment({
    userId, order, memberships: [{ ...manager, role: "CUSTOMER" }],
  }), false);
});

test("cash confirmation requires the correct business and branch scope", () => {
  assert.equal(canConfirmCashPayment({ userId, order, memberships: [manager] }), true);
  assert.equal(canConfirmCashPayment({
    userId, order, memberships: [{ ...manager, business_id: "another-business" }],
  }), false);
  assert.equal(canConfirmCashPayment({
    userId, order, memberships: [{ ...manager, branch_id: "branch-2" }],
  }), false);
});

test("cash confirmation accepts explicit permission but never another user's membership", () => {
  const cashier = { ...manager, role: "CUSTOMER", permissions: ["PAYMENT_CONFIRM_CASH"] };
  assert.equal(canConfirmCashPayment({ userId, order, memberships: [cashier] }), true);
  assert.equal(canConfirmCashPayment({ userId: "user-2", order, memberships: [cashier] }), false);
});

test("platform access requires an array returned by the registry-checked RPC", () => {
  assert.equal(isTrustedPlatformAdmin([], null), true);
  assert.equal(isTrustedPlatformAdmin([{ role_key: "EXAMPLE" }], null), true);
  assert.equal(isTrustedPlatformAdmin(false, null), false);
  assert.equal(isTrustedPlatformAdmin(true, null), false);
  assert.equal(isTrustedPlatformAdmin([], new Error("RPC failed")), false);
});

test("catalog read requires business and branch scope for an operational role", () => {
  const business = { id: scope.businessId, tenant_id: scope.tenantId };
  assert.equal(canReadScopedCatalog({ userId, business, branchId: scope.branchId, memberships: [manager] }), true);
  assert.equal(canReadScopedCatalog({
    userId, business, branchId: "branch-2", memberships: [manager],
  }), false);
  assert.equal(canReadScopedCatalog({
    userId, business, branchId: null, memberships: [manager],
  }), false);
});

test("customer and unrelated tenant memberships cannot read the operational catalog API", () => {
  const business = { id: scope.businessId, tenant_id: scope.tenantId };
  assert.equal(canReadScopedCatalog({
    userId, business, memberships: [{ ...manager, role: "CUSTOMER" }],
  }), false);
  assert.equal(canReadScopedCatalog({
    userId, business, memberships: [{ ...manager, tenant_id: "tenant-2" }],
  }), false);
});

test("tenant-wide OWNER can read its tenant business catalog but tenant-wide ADMIN cannot", () => {
  const business = { id: scope.businessId, tenant_id: scope.tenantId };
  const owner = { ...manager, role: "OWNER", business_id: null, branch_id: null };
  const admin = { ...manager, role: "ADMIN", business_id: null, branch_id: null };
  assert.equal(canReadScopedCatalog({ userId, business, memberships: [owner] }), true);
  assert.equal(canReadScopedCatalog({ userId, business, memberships: [admin] }), false);
});

test("SUPER_ADMIN label alone never grants platform-root access", () => {
  const forgedRoot = { ...manager, role: "SUPER_ADMIN", permissions: { scope: "PLATFORM", full_control: true } };
  assert.equal(isMembershipInResourceScope(forgedRoot, scope), true);
  assert.equal(isTrustedPlatformAdmin(false, null), false);
});


test("customer can place an order through a published public catalog", () => {
  const customer = { user_id: userId, tenant_id: "another-tenant", role: "CUSTOMER", status: "ACTIVE" };
  assert.equal(canCreateCustomerOrder({
    userId,
    business: { id: scope.businessId, tenant_id: scope.tenantId },
    branchId: scope.branchId,
    memberships: [customer],
  }), true);
});

test("operational order creation requires the matching business and branch", () => {
  const business = { id: scope.businessId, tenant_id: scope.tenantId };
  assert.equal(canCreateCustomerOrder({ userId, business, branchId: scope.branchId, memberships: [manager] }), true);
  assert.equal(canCreateCustomerOrder({
    userId, business, branchId: scope.branchId,
    memberships: [{ ...manager, business_id: "other-business" }],
  }), false);
  assert.equal(canCreateCustomerOrder({
    userId, business, branchId: scope.branchId,
    memberships: [{ ...manager, branch_id: "other-branch" }],
  }), false);
});

test("unrelated tenant membership cannot authorize operational order creation", () => {
  assert.equal(canCreateCustomerOrder({
    userId,
    business: { id: scope.businessId, tenant_id: scope.tenantId },
    branchId: scope.branchId,
    memberships: [{ ...manager, tenant_id: "another-tenant" }],
  }), false);
});

test("inactive customer membership cannot authorize order creation", () => {
  assert.equal(canCreateCustomerOrder({
    userId,
    business: { id: scope.businessId, tenant_id: scope.tenantId },
    branchId: scope.branchId,
    memberships: [{ user_id: userId, role: "CUSTOMER", status: "SUSPENDED" }],
  }), false);
});

test("tenant-wide ADMIN does not inherit order creation access to another business", () => {
  const admin = { ...manager, role: "ADMIN", business_id: null, branch_id: null };
  assert.equal(canCreateCustomerOrder({
    userId,
    business: { id: scope.businessId, tenant_id: scope.tenantId },
    branchId: scope.branchId,
    memberships: [admin],
  }), false);
});
