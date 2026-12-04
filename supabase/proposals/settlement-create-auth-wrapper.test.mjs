import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./SETTLEMENT_CREATE_AUTH_WRAPPER.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../functions/settlement-create/index.ts", import.meta.url), "utf8");

assert.match(sql, /ALTER FUNCTION public\.create_settlement_backend\([\s\S]*SET search_path TO 'pg_catalog, public, auth'/);
assert.match(sql, /CREATE OR REPLACE FUNCTION public\.create_settlement_authenticated/);
assert.match(sql, /SECURITY DEFINER[\s\S]*SET search_path = ''/);
assert.match(sql, /auth\.uid\(\)/);
assert.match(sql, /auth\.jwt\(\)/);
assert.match(sql, /public\.assert_financial_membership\(p_tenant_id\)/);
assert.match(sql, /public\.create_settlement_backend\(/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.create_settlement_authenticated/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.create_settlement_authenticated[\s\S]*TO authenticated/);
assert.match(edge, /userClient\.auth\.getUser\(\)/);
assert.match(edge, /userClient\.rpc\("create_settlement_authenticated"/);
assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY|admin\.auth\.getUser/);

console.log("SETTLEMENT_CREATE_AUTH_WRAPPER=PASS");
