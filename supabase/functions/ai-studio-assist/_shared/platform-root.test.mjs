import test from "node:test";
import assert from "node:assert/strict";
import { isTrustedPlatformAdminRegistryResult } from "./platform-root.mjs";

test("accepts only a successful array response from the private-registry RPC", () => {
  assert.equal(isTrustedPlatformAdminRegistryResult([], null), true);
  assert.equal(isTrustedPlatformAdminRegistryResult([{ role_key: "CUSTOM_ROLE" }], null), true);
});

test("denies non-array, missing, or malformed registry results", () => {
  assert.equal(isTrustedPlatformAdminRegistryResult(null, null), false);
  assert.equal(isTrustedPlatformAdminRegistryResult(undefined, null), false);
  assert.equal(isTrustedPlatformAdminRegistryResult({ is_admin: true }, null), false);
  assert.equal(isTrustedPlatformAdminRegistryResult(true, null), false);
});

test("denies every registry RPC error, including a non-admin denial", () => {
  assert.equal(isTrustedPlatformAdminRegistryResult([], new Error("PLATFORM_ADMIN_REQUIRED")), false);
  assert.equal(isTrustedPlatformAdminRegistryResult([{ role_key: "CUSTOM_ROLE" }], new Error("RPC unavailable")), false);
});
