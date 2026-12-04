import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = async (relative) => readFile(new URL(relative, import.meta.url), "utf8");
const catalogPlatformAdmin = await read("./catalog-platform-admin/index.ts");
const businessRegister = await read("./business-register/index.ts");
const approvalList = await read("./approval-list/index.ts");
const businessApproval = await read("./business-approval/index.ts");
const legalCms = await read("./legal-cms/index.ts");
const aiStudioAssist = await read("./ai-studio-assist/index.ts");

test("catalog platform admin requires the private registry before listing tenants", () => {
  assert.match(catalogPlatformAdmin, /userClient\.rpc\("mnty_platform_admin_list_custom_roles"\)/);
  assert.match(catalogPlatformAdmin, /isTrustedPlatformAdminRegistryResult\(registryRoles, registryError\)/);
  assert.match(catalogPlatformAdmin, /eq\("status", "ACTIVE"\)\.limit\(100\)/);
  assert.doesNotMatch(catalogPlatformAdmin, /platformMemberships/);
});

test("legacy SUPER_ADMIN membership metadata is not the catalog authority source", () => {
  assert.match(catalogPlatformAdmin, /isPlatformAdminMembership/);
  assert.doesNotMatch(catalogPlatformAdmin, /filter\(isPlatformAdminMembership\)/);
  assert.match(catalogPlatformAdmin, /Membership metadata is retained only for display\/immutability compatibility/);
});

test("business registration validates active tenant and registry-only platform root", () => {
  assert.match(businessRegister, /userClient\.rpc\("mnty_platform_admin_list_custom_roles"\)/);
  assert.match(businessRegister, /const superAdmin=!registryError&&Array\.isArray\(registryRoles\)/);
  assert.match(businessRegister, /ACTIVE_TENANT_REQUIRED/);
  assert.match(businessRegister, /organizations/);
  assert.doesNotMatch(businessRegister, /permissions\?\.scope==="PLATFORM"/);
  assert.doesNotMatch(businessRegister, /role\|\|""\)\.toUpperCase\(\)==="SUPER_ADMIN"/);
});

test("approval listing requires tenant-wide OWNER/ADMIN or private registry", () => {
  assert.match(approvalList, /userClient\.rpc\("mnty_platform_admin_list_custom_roles"\)/);
  assert.match(approvalList, /\["OWNER", "ADMIN"\]/);
  assert.match(approvalList, /!membership\.business_id && !membership\.branch_id/);
  assert.doesNotMatch(approvalList, /SUPER_ADMIN/);
});

test("business approval edge function validates identity before private atomic RPC", () => {
  assert.match(businessApproval, /auth\.getUser/);
  assert.match(businessApproval, /user\.is_anonymous/);
  assert.match(businessApproval, /schema\("private"\)\.rpc\("review_business_approval_atomic"/);
  assert.match(businessApproval, /p_actor_user_id:user\.id/);
});

test("global legal CMS requires platform registry or explicitly scoped platform LEGAL_ADMIN", () => {
  assert.match(legalCms, /userClient\.rpc\("mnty_platform_admin_list_custom_roles"\)/);
  assert.match(legalCms, /eq\("tenant_id","MNTY-PLATFORM"\)/);
  assert.match(legalCms, /eq\("role","LEGAL_ADMIN"\)/);
  assert.match(legalCms, /is\("business_id",null\)/);
  assert.match(legalCms, /is\("branch_id",null\)/);
  assert.doesNotMatch(legalCms, /SUPER_ADMIN|eq\("role","ADMIN"\)/);
});

test("AI Studio requires the private platform-admin registry, not membership flags", () => {
  assert.match(aiStudioAssist, /authenticated\.rpc\([\s\S]*"mnty_platform_admin_list_custom_roles"/);
  assert.match(aiStudioAssist, /isTrustedPlatformAdminRegistryResult\(registryResult, null\)/);
  assert.doesNotMatch(aiStudioAssist, /isPlatformRootMembership/);
});
