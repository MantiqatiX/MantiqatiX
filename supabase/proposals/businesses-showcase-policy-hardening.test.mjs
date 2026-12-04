import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./BUSINESSES_SHOWCASE_POLICY_HARDENING.sql", import.meta.url), "utf8");
const directory = await readFile(new URL("../functions/public-catalog-directory/index.ts", import.meta.url), "utf8");
const client = await readFile(new URL("../../src/lib/publicPagesDirectory.ts", import.meta.url), "utf8");

assert.match(sql, /DROP POLICY IF EXISTS "Public can view official showcase businesses"\s+ON public\.businesses/);
assert.doesNotMatch(sql, /DROP POLICY IF EXISTS "businesses_member_select"/);
assert.match(sql, /BEGIN;[\s\S]*COMMIT;/);
assert.match(directory, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(directory, /\.from\("businesses"\)[\s\S]*\.select\("id,tenant_id,organization_id,name,code,status,settings"\)/);
assert.match(directory, /return response\(origin, \{ businesses: results/);
assert.doesNotMatch(directory, /settings:\s*business\.settings/);
assert.match(client, /public-catalog-directory/);

console.log("BUSINESSES_SHOWCASE_POLICY_HARDENING=PASS");
