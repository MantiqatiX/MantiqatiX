import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./LEGAL_CMS_PLATFORM_ROOT_HARDENING.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../functions/legal-cms/index.ts", import.meta.url), "utf8");

assert.match(sql, /CREATE OR REPLACE FUNCTION private\.legal_is_admin\(p_user_id uuid\)/);
assert.match(sql, /FROM private\.platform_admins pa[\s\S]*pa\.user_id = p_user_id/);
assert.match(sql, /m\.tenant_id = 'MNTY-PLATFORM'[\s\S]*upper\(m\.role\) = 'LEGAL_ADMIN'[\s\S]*m\.business_id IS NULL[\s\S]*m\.branch_id IS NULL/);
assert.doesNotMatch(sql, /upper\(m\.role\) IN\s*\('SUPER_ADMIN','ADMIN','LEGAL_ADMIN'\)/);
assert.match(sql, /CREATE OR REPLACE FUNCTION private\.legal_is_admin\(\)/);
assert.match(sql, /SELECT private\.legal_is_admin\(auth\.uid\(\)\)/);
assert.match(sql, /CREATE OR REPLACE FUNCTION public\.legal_is_admin\(p_user_id uuid DEFAULT auth\.uid\(\)\)/);
assert.match(sql, /ALTER POLICY %I ON %I\.%I USING/);
assert.match(sql, /private\.legal_is_admin\(\)/);
assert.match(sql, /REVOKE ALL ON FUNCTION private\.legal_is_admin\(uuid\) FROM PUBLIC, anon, authenticated/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION private\.legal_is_admin\(\) TO anon, authenticated/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.legal_is_admin\(uuid\) TO service_role/);
assert.match(sql, /BEGIN;[\s\S]*COMMIT;/);

assert.match(edge, /auth\.getUser\(a\.slice\(7\)\)/);
assert.match(edge, /db\.rpc\("legal_is_admin",\{p_user_id:user\.id\}\)/);
assert.match(edge, /if\(isLegalAdmin!==true\)return json\(\{error:"LEGAL_ADMIN_REQUIRED"\},403\)/);
assert.doesNotMatch(edge, /from\("user_memberships"\)/);

console.log("LEGAL_CMS_PLATFORM_ROOT_HARDENING=PASS");
