import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./BUSINESS_DEACTIVATE_AUTHORIZATION_HARDENING.sql", import.meta.url), "utf8");
const edge = await readFile(new URL("../functions/business-deactivate/index.ts", import.meta.url), "utf8");

assert.match(sql, /SECURITY DEFINER[\s\S]*SET search_path = ''/);
assert.match(sql, /auth\.uid\(\)/);
assert.match(sql, /public\.mnty_can_platform_admin\(\)/);
assert.match(sql, /m\.tenant_id = b\.tenant_id/);
assert.match(sql, /m\.business_id = b\.id OR m\.business_id IS NULL/);
assert.match(sql, /m\.branch_id IS NULL/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.deactivate_business\(uuid, text\)[\s\S]*FROM PUBLIC, anon, service_role/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.deactivate_business\(uuid, text\)[\s\S]*TO authenticated/);

assert.match(edge, /SUPABASE_ANON_KEY/);
assert.ok(edge.includes('const allowedOrigin = "https://mantiqatix.github.io"'));
assert.match(edge, /global: \{ headers: \{ Authorization: authorization \} \}/);
assert.match(edge, /userClient\.auth\.getUser\(\)/);
assert.match(edge, /userClient\.rpc\("deactivate_business"/);
assert.doesNotMatch(edge, /SUPABASE_SERVICE_ROLE_KEY/);
assert.doesNotMatch(edge, /admin\.rpc\("deactivate_business"/);

console.log("BUSINESS_DEACTIVATE_AUTHORIZATION_HARDENING=PASS");
