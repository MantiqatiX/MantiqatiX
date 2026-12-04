import assert from "node:assert/strict";
import test from "node:test";
import { buildGlobalOrTenantScope, isNonProductionTenant } from "./tenant-scope.mjs";

test("blocks DEMO tenants identified by environment even when names and IDs overlap production", () => {
  assert.equal(isNonProductionTenant({
    id: "MNTY-PLATFORM",
    name: "MantiqatiX DEMO",
    code: "MNTY-DEMO",
    status: "ACTIVE",
    settings: { environment: "DEMO", synthetic_data_only: true },
  }), true);
});

test("blocks synthetic data and explicit non-production flags", () => {
  for (const flag of ["synthetic_data_only", "is_demo", "is_test", "is_preview", "is_sandbox"]) {
    assert.equal(isNonProductionTenant({ id: "tenant-1", name: "Tenant", settings: { [flag]: true } }), true, flag);
  }
});

test("blocks non-production identifiers and environment labels", () => {
  for (const marker of ["TEST", "ISOLATION", "DEMO", "SANDBOX", "STAGING", "PREVIEW", "DEVELOPMENT", "QA", "UAT"]) {
    assert.equal(isNonProductionTenant({ id: "tenant-" + marker, settings: {} }), true, marker);
    assert.equal(isNonProductionTenant({ id: "tenant-1", settings: { environment: marker } }), true, marker);
  }
});

test("blocks whitespace-delimited non-production purpose markers", () => {
  assert.equal(isNonProductionTenant({ id: "tenant-1", settings: { purpose: "internal staging preview" } }), true);
});

test("allows the observed Production tenant when its explicit environment flags are not set", () => {
  assert.equal(isNonProductionTenant({
    id: "MNTY-PLATFORM",
    name: "MNTY Platform",
    code: "MNTY",
    status: "ACTIVE",
    settings: { synthetic_data_only: false, environment: "production" },
  }), false);
});

test("fails closed for malformed tenant metadata", () => {
  assert.equal(isNonProductionTenant(null), true);
  assert.equal(isNonProductionTenant([]), true);
});


test("fails closed when tenant settings metadata is malformed", () => {
  assert.equal(isNonProductionTenant({ id: "tenant-1", settings: "not-an-object" }), true);
  assert.equal(isNonProductionTenant({ id: "tenant-1", settings: [] }), true);
});

test("builds a global plus allowlisted tenant filter", () => {
  assert.equal(buildGlobalOrTenantScope(["MNTY-PLATFORM"]), "tenant_id.is.null,tenant_id.in.(MNTY-PLATFORM)");
});

test("rejects empty and malformed tenant scopes before building a database filter", () => {
  assert.throws(() => buildGlobalOrTenantScope([]), /INVALID_TENANT_SCOPE/);
  assert.throws(() => buildGlobalOrTenantScope(["MNTY-PLATFORM),tenant_id.not.is.null"]), /INVALID_TENANT_SCOPE/);
  assert.throws(() => buildGlobalOrTenantScope([null]), /INVALID_TENANT_SCOPE/);
});
