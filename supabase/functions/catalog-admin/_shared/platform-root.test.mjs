import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isPlatformRootMembership } from "./platform-root.mjs";

const root = {
  status: "ACTIVE",
  role: "SUPER_ADMIN",
  tenant_id: "MNTY-PLATFORM",
  business_id: null,
  branch_id: null,
  permissions: { scope: "PLATFORM", full_control: true },
};

test("active global SUPER_ADMIN membership with full platform scope is accepted", () => {
  assert.equal(isPlatformRootMembership(root), true);
});

test("generic admin permission alone never grants platform scope", () => {
  for (const role of ["ADMIN", "OWNER", "BUSINESS_OWNER", "MANAGER"]) {
    assert.equal(isPlatformRootMembership({
      ...root,
      role,
      permissions: { admin: true, platform: true, all_modules: true },
    }), false, role);
  }
});

test("branch-scoped SUPER_ADMIN membership is denied", () => {
  assert.equal(isPlatformRootMembership({ ...root, branch_id: "branch-1" }), false);
});

test("business-scoped SUPER_ADMIN membership is denied", () => {
  assert.equal(isPlatformRootMembership({ ...root, business_id: "11111111-1111-1111-1111-111111111111" }), false);
});

test("inactive or suspended root membership is denied", () => {
  for (const status of ["INACTIVE", "SUSPENDED", "PENDING", ""]) {
    assert.equal(isPlatformRootMembership({ ...root, status }), false, status);
  }
});

test("SUPER_ADMIN without explicit PLATFORM scope is denied", () => {
  assert.equal(isPlatformRootMembership({ ...root, permissions: { full_control: true } }), false);
});

test("SUPER_ADMIN without explicit full_control true is denied", () => {
  for (const full_control of [false, "true", 1, null, undefined]) {
    assert.equal(isPlatformRootMembership({ ...root, permissions: { scope: "PLATFORM", full_control } }), false);
  }
});

test("array and malformed permissions are denied", () => {
  assert.equal(isPlatformRootMembership({ ...root, permissions: [] }), false);
  assert.equal(isPlatformRootMembership({ ...root, permissions: null }), false);
  assert.equal(isPlatformRootMembership({ ...root, permissions: "PLATFORM" }), false);
});

test("role matching is case normalized but does not accept aliases", () => {
  assert.equal(isPlatformRootMembership({ ...root, role: "super_admin" }), true);
  assert.equal(isPlatformRootMembership({ ...root, role: "PLATFORM_ADMIN" }), false);
});

test("missing membership and malformed membership values are denied", () => {
  assert.equal(isPlatformRootMembership(null), false);
  assert.equal(isPlatformRootMembership(undefined), false);
  assert.equal(isPlatformRootMembership("SUPER_ADMIN"), false);
});

test("catalog-admin uses strict root membership instead of the generic admin permission RPC", () => {
  const source = readFileSync(new URL("../index.ts", import.meta.url), "utf8");
  assert.match(source, /activeMemberships\.some\(isPlatformRootMembership\)/);
  assert.doesNotMatch(source, /mnty_can_platform_admin/);
});
