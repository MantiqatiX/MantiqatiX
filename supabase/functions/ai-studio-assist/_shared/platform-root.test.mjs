import test from "node:test";
import assert from "node:assert/strict";
import { isPlatformRootMembership } from "./platform-root.mjs";

const root = {
  status: "ACTIVE", role: "SUPER_ADMIN", business_id: null, branch_id: null,
  permissions: { scope: "PLATFORM", full_control: true },
};

test("accepts only an active global platform SUPER_ADMIN", () => {
  assert.equal(isPlatformRootMembership(root), true);
});
test("denies business and branch scoped root memberships", () => {
  assert.equal(isPlatformRootMembership({ ...root, business_id: "business-1" }), false);
  assert.equal(isPlatformRootMembership({ ...root, branch_id: "branch-1" }), false);
});
test("denies generic admin roles even with admin flags", () => {
  for (const role of ["ADMIN", "OWNER", "BUSINESS_OWNER", "MANAGER"]) {
    assert.equal(isPlatformRootMembership({ ...root, role, permissions: { scope: "PLATFORM", full_control: true, admin: true } }), false);
  }
});
test("denies inactive or incomplete platform memberships", () => {
  assert.equal(isPlatformRootMembership({ ...root, status: "SUSPENDED" }), false);
  assert.equal(isPlatformRootMembership({ ...root, permissions: { scope: "PLATFORM", full_control: false } }), false);
  assert.equal(isPlatformRootMembership(null), false);
});
