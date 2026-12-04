import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import testRunner from "node:test";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

testRunner("platform admin console requires the private platform-admin registry", () => {
  assert.match(source, /actorClient\.rpc\("mnty_platform_admin_list_custom_roles"\)/);
  assert.match(source, /registryError\|\|!Array\.isArray\(registryResult\)/);
  assert.match(source, /service\.auth\.getUser\(token\)/);
  assert.match(source, /actor\.is_anonymous/);
  assert.match(source, /user\?\.email_confirmed_at\?user\.email:null/);
  assert.match(source, /user\?\.phone_confirmed_at\?user\.phone:null/);
});

testRunner("platform admin console exposes explicit read actions and one audited business RPC action", () => {
  for (const action of ["OVERVIEW", "LIST_BUSINESSES", "LIST_USERS", "LIST_SUBSCRIPTIONS", "LIST_CONTENT", "LIST_CATEGORIES", "REPORTS", "MANAGE_BUSINESS"]) {
    assert.ok(new RegExp(`action\\s*===\\s*["']${action}["']`).test(source), "missing action " + action);
  }
  assert.match(source, /actorClient\.rpc\("mnty_platform_admin_manage_business"/);
  assert.doesNotMatch(source, /\.from\([^)]*\)\.(insert|update|delete)\s*\(/);
});

testRunner("platform admin console prevents cross-origin use and caching", () => {
  assert.match(source, /ORIGIN_NOT_ALLOWED/);
  assert.match(source, /Cache-Control":"no-store"/);
  assert.match(source, /PLATFORM_ADMIN_TENANT_ALLOWLIST/);
  assert.match(source, /TENANT_ALLOWLIST_NOT_CONFIGURED/);
  assert.match(source, /TENANT_ALLOWLIST_INVALID/);
  assert.match(source, /TEST_TENANT_ALLOWLIST_BLOCKED/);
  assert.match(source, /isNonProductionTenant\(tenant\)/);
  assert.match(source, /action==="OVERVIEW"\|\|action==="LIST_SUBSCRIPTIONS"/);
});

testRunner("platform admin content includes global legal documents and validates tenant IDs", () => {
  assert.match(source, /buildGlobalOrTenantScope\(tenantIds\)/);
  assert.match(source, /\.or\(legalDocumentScope\)/);
  assert.match(source, /A-Za-z0-9_-\]\{1,80\}/);
});

testRunner("platform admin tenant allowlist is enforced before business mutations", () => {
  assert.ok(source.indexOf("const configuredTenantIds=") < source.indexOf('if(action==="MANAGE_BUSINESS")'));
  assert.match(source, /\.eq\("id",businessId\)\.in\("tenant_id",tenantIds\)\.maybeSingle\(\)/);
  assert.match(source, /if\(!targetBusiness\)return json\(origin,\{error:"BUSINESS_NOT_FOUND"\},404\)/);
  assert.match(source, /limit\(5001\)/);
  assert.match(source, /BUSINESS_DIRECTORY_LIMIT_EXCEEDED/);
});

testRunner("platform admin console bounds request bytes before parsing and requires JSON", () => {
  assert.match(source, /Content-Length/);
  assert.match(source, /reader\.read\(\)/);
  assert.match(source, /total>maxBytes/);
  assert.match(source, /TextDecoder\("utf-8",\{fatal:true\}\)/);
  assert.match(source, /JSON_REQUIRED/);
  assert.match(source, /REQUEST_TOO_LARGE/);
  assert.match(source, /Math\.min\(n,1000\)/);
  assert.match(source, /pageSize=25/);
});

testRunner("directory search treats input as literal text and strips filter grammar", () => {
  assert.match(source, /replace\(\/\[\^\\p\{L\}\\p\{N\}\\s-\]\/gu," "\)/);
  assert.match(source, /replace\(\/\\s\+\/g," "\)\.trim\(\)/);
});

testRunner("platform admin console does not echo untrusted backend errors", () => {
  assert.match(source, /SAFE_SERVER_ERRORS\.has\(message\)/);
  assert.match(source, /PLATFORM_ADMIN_CONSOLE_FAILED/);
  assert.doesNotMatch(source, /json\(origin,\{error:message\},500\)/);
});
