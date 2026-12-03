import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isTrustedPlatformAdminRegistryResult } from "./platform-root.mjs";

test("accepts a successful array returned by the private platform-admin registry RPC", () => {
  assert.equal(isTrustedPlatformAdminRegistryResult([], null), true);
  assert.equal(
    isTrustedPlatformAdminRegistryResult([{ id: "role-1", role_key: "SUPPORT" }], null),
    true,
  );
});

test("denies missing, scalar, and malformed registry responses", () => {
  for (const result of [null, undefined, true, false, "SUPER_ADMIN", {}, 1]) {
    assert.equal(isTrustedPlatformAdminRegistryResult(result, null), false);
  }
});

test("denies a registry RPC error even if it contains array-shaped data", () => {
  assert.equal(
    isTrustedPlatformAdminRegistryResult([{ role_key: "ADMIN" }], new Error("PLATFORM_ADMIN_REQUIRED")),
    false,
  );
  assert.equal(isTrustedPlatformAdminRegistryResult([], new Error("RPC_UNAVAILABLE")), false);
});

test("catalog-admin obtains platform authority from the user-authenticated private registry RPC", () => {
  const source = readFileSync(new URL("../index.ts", import.meta.url), "utf8");
  assert.match(source, /userClient\.rpc\(["']mnty_platform_admin_list_custom_roles["']\)/);
  assert.match(source, /isTrustedPlatformAdminRegistryResult\(/);
  assert.doesNotMatch(source, /mnty_can_platform_admin/);
  assert.doesNotMatch(source, /activeMemberships\.some\(isPlatformRootMembership\)/);
});
