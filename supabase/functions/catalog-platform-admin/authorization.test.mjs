import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

assert.match(source, /userClient\.rpc\("mnty_can_platform_admin"\)/);
assert.match(source, /if \(registryError\)[\s\S]*PLATFORM_ADMIN_VERIFICATION_FAILED[\s\S]*503/);
assert.match(source, /if \(registryResult !== true\)[\s\S]*PLATFORM_ADMIN_REQUIRED[\s\S]*403/);
assert.doesNotMatch(source, /platformMemberships/);
assert.doesNotMatch(source, /\.filter\(hasPlatformAdminMetadata\)/);
assert.match(source, /\.from\("tenants"\)[\s\S]*\.eq\("status", "ACTIVE"\)/);
assert.doesNotMatch(source, /\.in\("id", tenantIds\)/);
assert.match(source, /hasPlatformAdminMetadata/);

console.log("CATALOG_PLATFORM_ADMIN_REGISTRY_AUTH=PASS");
