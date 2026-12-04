import test from "node:test";
import assert from "node:assert/strict";
import { canCreateBusinessBranch, canUpdateBusinessBranchLocation, isTrustedPlatformAdminRegistryResult, validateBranchLocationCoordinates } from "./authorization.mjs";

const scope = { tenantId: "tenant-main", businessId: "11111111-1111-1111-1111-111111111111" };
const businessOwner = {
  id: "membership-1",
  tenant_id: scope.tenantId,
  business_id: scope.businessId,
  branch_id: null,
  role: "BUSINESS_OWNER",
  status: "ACTIVE",
  permissions: { owner: true, manage_branches: true },
};

test("business-wide owner may create a branch for the same tenant and business", () => {
  assert.equal(canCreateBusinessBranch(businessOwner, scope), true);
});

test("branch-scoped owner cannot create another branch", () => {
  assert.equal(canCreateBusinessBranch({ ...businessOwner, branch_id: "branch-1" }, scope), false);
});

test("membership from another business cannot create a branch", () => {
  assert.equal(canCreateBusinessBranch({ ...businessOwner, business_id: "22222222-2222-2222-2222-222222222222" }, scope), false);
});

test("membership from another tenant cannot create a branch", () => {
  assert.equal(canCreateBusinessBranch({ ...businessOwner, tenant_id: "tenant-other" }, scope), false);
});

test("inactive membership cannot create a branch", () => {
  assert.equal(canCreateBusinessBranch({ ...businessOwner, status: "SUSPENDED" }, scope), false);
});

test("customer, employee, and service-provider roles cannot create branches", () => {
  for (const role of ["CUSTOMER", "EMPLOYEE", "STAFF", "SERVICE_PROVIDER", "SUPPORT", "FINANCE_MANAGER"]) {
    assert.equal(canCreateBusinessBranch({ ...businessOwner, role }, scope), false, role);
  }
});

test("tenant-wide manager without a business assignment cannot create a branch", () => {
  assert.equal(canCreateBusinessBranch({ ...businessOwner, role: "MANAGER", business_id: null }, scope), false);
});

test("branch creation is denied when account restrictions explicitly disable access", () => {
  assert.equal(canCreateBusinessBranch({
    ...businessOwner,
    permissions: { owner: true, manage_branches: true, account_restricted: true },
  }, scope), false);
});

test("branch creation is denied when permissions explicitly disable it", () => {
  assert.equal(canCreateBusinessBranch({
    ...businessOwner,
    permissions: { manage_branches: false },
  }, scope), false);
});

test("branch creation is denied when the BRANCHES module is disabled", () => {
  assert.equal(canCreateBusinessBranch({
    ...businessOwner,
    permissions: { modules: { BRANCHES: false } },
  }, scope), false);
});

test("branch creation is denied for a view-only branch module", () => {
  assert.equal(canCreateBusinessBranch({
    ...businessOwner,
    permissions: { modules: { BRANCHES: ["view"] } },
  }, scope), false);
});

test("branch creation is denied for string read-only branch module modes", () => {
  for (const mode of ["view", "read", "read_only", "readonly", "none", "disabled"]) {
    assert.equal(canCreateBusinessBranch({
      ...businessOwner,
      permissions: { modules: { BRANCHES: mode } },
    }, scope), false, mode);
  }
});

test("registered platform admin accepts a successful registry RPC result, including no custom roles", () => {
  assert.equal(isTrustedPlatformAdminRegistryResult([], null), true);
  assert.equal(isTrustedPlatformAdminRegistryResult([{ role_id: "role-1" }], null), true);
});

test("platform admin registry errors fail closed", () => {
  assert.equal(isTrustedPlatformAdminRegistryResult(null, new Error("RPC unavailable")), false);
  assert.equal(isTrustedPlatformAdminRegistryResult([], new Error("permission denied")), false);
});

test("non-array registry responses fail closed", () => {
  for (const result of [null, undefined, {}, "true", true]) {
    assert.equal(isTrustedPlatformAdminRegistryResult(result, null), false);
  }
});

test("branch coordinate validation accepts bounded numeric and string pairs", () => {
  assert.deepEqual(validateBranchLocationCoordinates("30.0444", "31.2357"), {
    valid: true,
    latitude: 30.0444,
    longitude: 31.2357,
  });
  assert.deepEqual(validateBranchLocationCoordinates(-90, 180), {
    valid: true,
    latitude: -90,
    longitude: 180,
  });
});

test("branch coordinate validation rejects blank, partial, non-number and out-of-range pairs", () => {
  for (const [latitude, longitude, error] of [
    ["", "", "BRANCH_COORDINATES_REQUIRED"],
    [null, 31, "BRANCH_COORDINATES_REQUIRED"],
    [30, " ", "BRANCH_COORDINATES_REQUIRED"],
    [true, 31, "BRANCH_COORDINATES_REQUIRED"],
    [{ value: 30 }, 31, "BRANCH_COORDINATES_REQUIRED"],
    ["NaN", 31, "INVALID_LATITUDE"],
    [91, 31, "INVALID_LATITUDE"],
    [30, 181, "INVALID_LONGITUDE"],
  ]) {
    assert.deepEqual(validateBranchLocationCoordinates(latitude, longitude), { valid: false, error });
  }
});

test("business-wide owner or admin may update a branch location for the same business", () => {
  for (const role of ["OWNER", "BUSINESS_OWNER", "ADMIN"]) {
    assert.equal(canUpdateBusinessBranchLocation({ ...businessOwner, role }, scope), true, role);
  }
});

test("tenant-wide OWNER may update a business branch only within the same tenant", () => {
  const tenantOwner = { ...businessOwner, role: "OWNER", business_id: null };
  assert.equal(canUpdateBusinessBranchLocation(tenantOwner, scope), true);
  assert.equal(canUpdateBusinessBranchLocation({ ...tenantOwner, tenant_id: "tenant-other" }, scope), false);
  assert.equal(canUpdateBusinessBranchLocation({ ...tenantOwner, role: "BUSINESS_OWNER" }, scope), false);
  assert.equal(canUpdateBusinessBranchLocation({ ...tenantOwner, role: "ADMIN" }, scope), false);
});

test("branch location updates reject branch-scoped, manager and non-owner roles", () => {
  for (const membership of [
    { ...businessOwner, branch_id: "branch-1" },
    { ...businessOwner, role: "MANAGER" },
    { ...businessOwner, role: "BRANCH_MANAGER" },
    { ...businessOwner, role: "EMPLOYEE" },
    { ...businessOwner, role: "CUSTOMER" },
  ]) {
    assert.equal(canUpdateBusinessBranchLocation(membership, scope), false);
  }
});

test("branch location updates reject cross-tenant, cross-business and inactive memberships", () => {
  assert.equal(canUpdateBusinessBranchLocation({ ...businessOwner, tenant_id: "other" }, scope), false);
  assert.equal(canUpdateBusinessBranchLocation({ ...businessOwner, business_id: "other" }, scope), false);
  assert.equal(canUpdateBusinessBranchLocation({ ...businessOwner, status: "SUSPENDED" }, scope), false);
});

test("branch location updates respect explicit branch-management restrictions", () => {
  for (const permissions of [
    { manage_branches: false },
    { branches: false },
    { modules: { BRANCHES: false } },
    { modules: { BRANCHES: ["view"] } },
    { account_restricted: true },
  ]) {
    assert.equal(canUpdateBusinessBranchLocation({ ...businessOwner, permissions }, scope), false);
  }
});
