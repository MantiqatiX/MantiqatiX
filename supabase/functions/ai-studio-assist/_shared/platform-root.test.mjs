import test from "node:test";
import assert from "node:assert/strict";
import { isTrustedPlatformAdminBooleanResult } from "./platform-root.mjs";

test("accepts only literal true from the private-registry boolean RPC", () => {
  assert.equal(isTrustedPlatformAdminBooleanResult(true, null), true);
});

test("denies false, truthy strings, arrays, objects, and missing results", () => {
  assert.equal(isTrustedPlatformAdminBooleanResult(false, null), false);
  assert.equal(isTrustedPlatformAdminBooleanResult("true", null), false);
  assert.equal(isTrustedPlatformAdminBooleanResult([], null), false);
  assert.equal(isTrustedPlatformAdminBooleanResult([{ role_key: "CUSTOM_ROLE" }], null), false);
  assert.equal(isTrustedPlatformAdminBooleanResult({ is_admin: true }, null), false);
  assert.equal(isTrustedPlatformAdminBooleanResult(null, null), false);
});

test("denies all RPC errors even if the returned data is true", () => {
  assert.equal(isTrustedPlatformAdminBooleanResult(true, new Error("RPC unavailable")), false);
});
