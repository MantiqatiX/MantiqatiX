import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

assert.match(source, /const allowedRoles=new Set\(\["SERVICE_PROVIDER","BUSINESS_OWNER","OWNER","ADMIN"\]\)/);
assert.match(source, /if\(!membership\)[\s\S]*userClient\.rpc\("mnty_can_platform_admin"\)/);
assert.match(source, /if\(registryError\)return response\(\{error:"PLATFORM_ADMIN_VERIFICATION_FAILED"\},503\)/);
assert.match(source, /superAdmin=registeredPlatformRoot===true/);
assert.match(source, /if\(!membership&&!superAdmin\)return response\(\{error:"BUSINESS_CREATE_ROLE_REQUIRED"\},403\)/);
assert.doesNotMatch(source, /permissions\?\.scope|permissions\?\.full_control/);

console.log("BUSINESS_REGISTER_REGISTRY_AUTH=PASS");
