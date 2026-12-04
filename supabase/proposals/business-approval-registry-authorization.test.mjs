import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./BUSINESS_APPROVAL_REGISTRY_AUTHORIZATION.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../functions/business-approval/index.ts", import.meta.url), "utf8");

assert.match(sql, /CREATE OR REPLACE FUNCTION private\.review_business_approval_atomic/);
assert.match(sql, /SECURITY DEFINER[\s\S]*SET search_path TO ''/);
assert.match(sql, /FROM private\.platform_admins pa[\s\S]*pa\.user_id = p_actor_user_id/);
assert.match(sql, /upper\(m\.role\) IN \('OWNER', 'ADMIN'\)/);
assert.match(sql, /m\.business_id IS NULL[\s\S]*m\.branch_id IS NULL/);
assert.doesNotMatch(sql, /SUPER_ADMIN/);
assert.match(sql, /upper\(m\.role\) IN \('BUSINESS_OWNER', 'OWNER'\)/);
assert.match(sql, /REVOKE ALL ON FUNCTION private\.review_business_approval_atomic[\s\S]*FROM authenticated/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION private\.review_business_approval_atomic[\s\S]*TO service_role/);
assert.match(edge, /auth\.getUser\(auth\.slice\(7\)\.trim\(\)\)/);
assert.match(edge, /user\.is_anonymous/);
assert.match(edge, /p_actor_user_id:user\.id/);
assert.match(edge, /db\.schema\("private"\)\.rpc\("review_business_approval_atomic"/);
assert.doesNotMatch(edge, /permissions\?\.scope|permissions\?\.full_control|SUPER_ADMIN/);

console.log("BUSINESS_APPROVAL_REGISTRY_AUTHORIZATION=PASS");
