import test from "node:test";
import assert from "node:assert/strict";
import { canCreateMerchantSettlement } from "./settlement-authorization.mjs";

const membership = (overrides = {}) => ({
  status: "ACTIVE",
  tenant_id: "tenant-a",
  business_id: "business-a",
  branch_id: null,
  role: "FINANCE",
  ...overrides,
});

const request = (overrides = {}) => ({
  memberships: [membership()],
  tenantId: "tenant-a",
  businessId: "business-a",
  beneficiaryType: "MERCHANT",
  beneficiaryId: "business-a",
  businessActive: true,
  ...overrides,
});

test("allows only an active business-wide finance membership for its own merchant settlement", () => {
  assert.equal(canCreateMerchantSettlement(request()), true);
});

test("rejects cross-business beneficiary identifiers", () => {
  assert.equal(canCreateMerchantSettlement(request({ beneficiaryId: "business-b" })), false);
  assert.equal(canCreateMerchantSettlement(request({ businessId: "business-b" })), false);
});

test("rejects cross-tenant and inactive memberships", () => {
  assert.equal(canCreateMerchantSettlement(request({ memberships: [membership({ tenant_id: "tenant-b" })] })), false);
  assert.equal(canCreateMerchantSettlement(request({ memberships: [membership({ status: "INACTIVE" })] })), false);
});

test("rejects branch-scoped memberships and non-finance roles", () => {
  assert.equal(canCreateMerchantSettlement(request({ memberships: [membership({ branch_id: "branch-a" })] })), false);
  assert.equal(canCreateMerchantSettlement(request({ memberships: [membership({ role: "MANAGER" })] })), false);
  assert.equal(canCreateMerchantSettlement(request({ memberships: [membership({ role: "STAFF" })] })), false);
});

test("rejects partner settlements and inactive businesses", () => {
  assert.equal(canCreateMerchantSettlement(request({ beneficiaryType: "PARTNER", beneficiaryId: "partner-a" })), false);
  assert.equal(canCreateMerchantSettlement(request({ businessActive: false })), false);
});
