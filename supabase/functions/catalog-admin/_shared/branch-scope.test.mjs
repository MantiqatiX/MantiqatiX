import test from "node:test";
import assert from "node:assert/strict";
import { catalogMembershipMatchesBranch } from "./branch-scope.mjs";

test("business-wide owner and admin memberships can operate across branches", () => {
  for (const role of ["OWNER", "BUSINESS_OWNER", "ADMIN", "PROVIDER_OWNER", "PROVIDER_ADMIN"]) {
    assert.equal(catalogMembershipMatchesBranch({ role, branch_id: null }, "branch-a"), true);
  }
});

test("manager and branch-manager memberships require an assigned branch", () => {
  for (const role of ["MANAGER", "BRANCH_MANAGER"]) {
    assert.equal(catalogMembershipMatchesBranch({ role, branch_id: null }, "branch-a"), false);
    assert.equal(catalogMembershipMatchesBranch({ role, branch_id: "" }, "branch-a"), false);
  }
});

test("manager and branch-manager memberships are restricted to their assigned branch", () => {
  for (const role of ["MANAGER", "BRANCH_MANAGER"]) {
    assert.equal(catalogMembershipMatchesBranch({ role, branch_id: "branch-a" }, "branch-a"), true);
    assert.equal(catalogMembershipMatchesBranch({ role, branch_id: "branch-a" }, "branch-b"), false);
    assert.equal(catalogMembershipMatchesBranch({ role, branch_id: "branch-a" }, null), false);
  }
});

test("branch-scoped owner/admin memberships also require a matching branch", () => {
  for (const role of ["OWNER", "BUSINESS_OWNER", "ADMIN"]) {
    assert.equal(catalogMembershipMatchesBranch({ role, branch_id: "branch-a" }, "branch-a"), true);
    assert.equal(catalogMembershipMatchesBranch({ role, branch_id: "branch-a" }, "branch-b"), false);
  }
});
