import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hasExactlyOneActiveDemoCustomerMembership,
  isPubliclyOrderableDemoItem,
} from "../../supabase/functions/demo-order-create/guards.ts";

const userId = "user-customer";
const tenantId = "MNTY-PLATFORM";
const businessId = "11111111-1111-4111-8111-111111111111";
const branchId = "22222222-2222-4222-8222-222222222222";
const membership = {
  id: "membership-customer",
  user_id: userId,
  tenant_id: tenantId,
  business_id: null,
  branch_id: null,
  role: "CUSTOMER",
  status: "ACTIVE",
};
const item = {
  id: "33333333-3333-4333-8333-333333333333",
  tenant_id: tenantId,
  business_id: businessId,
  branch_id: branchId,
  status: "ACTIVE",
  metadata: {
    environment: "DEMO",
    synthetic_only: true,
    catalog_public: { is_available: true, show_price: true },
    demo_stock: 5,
  },
};

test("allows exactly one active, unscoped CUSTOMER membership for the same DEMO tenant", () => {
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([membership], userId, tenantId), true);
});

test("rejects missing, duplicated, foreign, inactive, non-customer and scoped memberships", () => {
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([], userId, tenantId), false);
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([membership, membership], userId, tenantId), false);
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([{ ...membership, user_id: "other-user" }], userId, tenantId), false);
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([{ ...membership, status: "SUSPENDED" }], userId, tenantId), false);
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([{ ...membership, role: "MANAGER" }], userId, tenantId), false);
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([{ ...membership, business_id: businessId }], userId, tenantId), false);
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([{ ...membership, branch_id: branchId }], userId, tenantId), false);
  assert.equal(hasExactlyOneActiveDemoCustomerMembership([membership], userId, "OTHER-TENANT"), false);
  assert.equal(hasExactlyOneActiveDemoCustomerMembership(null, userId, tenantId), false);
});

test("accepts only an active, synthetic item explicitly available and priced for the exact branch", () => {
  assert.equal(isPubliclyOrderableDemoItem(item, { tenantId, businessId, branchId }), true);
});

test("rejects unpublished or mismatched catalog item rows", () => {
  const scope = { tenantId, businessId, branchId };
  assert.equal(isPubliclyOrderableDemoItem({ ...item, status: "INACTIVE" }, scope), false);
  assert.equal(isPubliclyOrderableDemoItem({ ...item, tenant_id: "OTHER" }, scope), false);
  assert.equal(isPubliclyOrderableDemoItem({ ...item, business_id: "OTHER" }, scope), false);
  assert.equal(isPubliclyOrderableDemoItem({ ...item, branch_id: "OTHER" }, scope), false);
  assert.equal(isPubliclyOrderableDemoItem({ ...item, metadata: { ...item.metadata, environment: "PRODUCTION" } }, scope), false);
  assert.equal(isPubliclyOrderableDemoItem({ ...item, metadata: { ...item.metadata, synthetic_only: false } }, scope), false);
  assert.equal(isPubliclyOrderableDemoItem({ ...item, metadata: { ...item.metadata, catalog_public: { is_available: false, show_price: true } } }, scope), false);
  assert.equal(isPubliclyOrderableDemoItem({ ...item, metadata: { ...item.metadata, catalog_public: { is_available: true, show_price: false } } }, scope), false);
  assert.equal(isPubliclyOrderableDemoItem({ ...item, metadata: { ...item.metadata, catalog_public: null } }, scope), false);
});
