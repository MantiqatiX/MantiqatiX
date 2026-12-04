import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(new URL("./MARKETING_PROVIDER_PROFILE_DIRECT_ACCESS_HARDENING.sql", import.meta.url), "utf8");
const directory = await readFile(new URL("../functions/public-catalog-directory/index.ts", import.meta.url), "utf8");
const client = await readFile(new URL("../../src/lib/publicPagesDirectory.ts", import.meta.url), "utf8");

assert.match(proposal, /DROP POLICY IF EXISTS "Public can view active marketing providers"/);
assert.match(proposal, /DROP POLICY IF EXISTS "CRM managers view marketing providers"/);
assert.match(proposal, /CREATE POLICY "CRM managers view marketing providers"/);
assert.match(proposal, /um\.tenant_id = b\.tenant_id/);
assert.match(proposal, /b\.id = marketing_provider_profiles\.business_id/);
assert.match(proposal, /um\.branch_id IS NULL/);
assert.match(proposal, /public\.mnty_can_platform_admin\(\)/);
assert.match(proposal, /REVOKE SELECT ON TABLE public\.marketing_provider_profiles FROM anon/);
assert.match(proposal, /GRANT SELECT ON TABLE public\.marketing_provider_profiles TO authenticated/);
assert.doesNotMatch(proposal, /FROM anon, authenticated/);
assert.doesNotMatch(proposal, /DROP POLICY IF EXISTS "Owners manage their marketing provider profile"/);
assert.match(proposal, /BEGIN;[\s\S]*COMMIT;/);

assert.match(directory, /SUPABASE_SERVICE_ROLE_KEY/);
assert.match(directory, /business_id,name_ar,name_en,provider_kind,description,slug,status,is_verified,is_featured/);
assert.doesNotMatch(directory, /settings:\s*profile\.settings/);
assert.match(client, /public-catalog-directory/);

console.log("MARKETING_PROVIDER_PROFILE_DIRECT_ACCESS_HARDENING=PASS");
