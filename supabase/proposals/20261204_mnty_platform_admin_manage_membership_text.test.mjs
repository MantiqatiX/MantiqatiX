import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./20261204_mnty_platform_admin_manage_membership_text.sql", import.meta.url), "utf8");

test("membership proposal uses text IDs and a private-registry root guard", () => {
  assert.match(sql, /mnty_platform_admin_manage_membership_text\(\s*p_membership_id text/);
  assert.match(sql, /FROM private\.platform_admins pa WHERE pa\.user_id = v_actor/);
  assert.match(sql, /SET search_path = ''/);
});

test("membership proposal locks the target and protects platform owners", () => {
  assert.match(sql, /WHERE id = trim\(p_membership_id\)\s+FOR UPDATE/);
  assert.match(sql, /PLATFORM_OWNER_MEMBERSHIP_PROTECTED/);
  assert.match(sql, /private\.platform_admins pa\s+WHERE pa\.user_id = v_membership\.user_id/);
});

test("membership role changes are scoped and use an explicit low-privilege allowlist", () => {
  assert.match(sql, /'CUSTOMER', 'BUSINESS_OWNER', 'OWNER', 'MANAGER',\s+'EMPLOYEE', 'STAFF', 'SERVICE_PROVIDER'/);
  assert.match(sql, /BUSINESS_SCOPE_REQUIRED_FOR_ROLE/);
  assert.match(sql, /BUSINESS_OWNER_ROLE_REQUIRES_BUSINESS_SCOPE/);
  assert.match(sql, /BUSINESS_TENANT_MISMATCH/);
  assert.match(sql, /BRANCH_BUSINESS_MISMATCH/);
  assert.doesNotMatch(sql, /'ADMIN'\s*,\s*'SUPER_ADMIN'/);
});

test("membership changes write a durable audit record and restrict RPC execution", () => {
  assert.match(sql, /INSERT INTO public\.audit_logs/);
  assert.match(sql, /REVOKE ALL ON FUNCTION/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION .* TO authenticated/);
});

test("proposal explicitly prohibits automatic application", () => {
  assert.match(sql, /PROPOSAL ONLY/);
});
