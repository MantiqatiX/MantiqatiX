import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const proposal = await readFile(new URL("./MARKETING_PROVIDER_PROFILE_DIRECT_ACCESS_HARDENING.sql", import.meta.url), "utf8");
const edgeFunction = await readFile(new URL("../functions/public-catalog-directory/index.ts", import.meta.url), "utf8");

test("proposal removes broad public provider-profile row policy", () => {
  assert.match(proposal, /DROP POLICY IF EXISTS\s+"Public can view active marketing providers"\s+ON public\.marketing_provider_profiles/i);
});

test("proposal revokes direct API-role SELECT on provider-profile base table", () => {
  assert.match(proposal, /REVOKE SELECT ON TABLE public\.marketing_provider_profiles\s+FROM anon, authenticated/i);
  assert.doesNotMatch(proposal, /GRANT\s+SELECT\s+ON\s+(?:TABLE\s+)?public\.marketing_provider_profiles\s+TO\s+(?:anon|authenticated)/i);
});

test("public directory continues through service-role Edge Function with explicit display-safe projection", () => {
  assert.match(edgeFunction, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(edgeFunction, /db\.from\(["']marketing_provider_profiles["']\)[\s\S]{0,300}\.select\(["']business_id,name_ar,name_en,provider_kind,description,slug,status,is_verified,is_featured["']\)/);
});

test("owner RLS remains functional through a narrow private-data predicate", () => {
  assert.match(proposal, /CREATE OR REPLACE FUNCTION public\.mnty_is_marketing_provider_profile_owner/);
  assert.match(proposal, /SECURITY DEFINER[\s\S]*SET search_path = ''/);
  assert.match(proposal, /auth\.uid\(\)/);
  assert.match(proposal, /auth\.jwt\(\)/);
  assert.match(proposal, /GRANT EXECUTE ON FUNCTION public\.mnty_is_marketing_provider_profile_owner\(uuid\)\s+TO authenticated/);

  const policies = [
    "digital_pages_owner_insert",
    "digital_pages_owner_select",
    "digital_pages_owner_update_draft",
    "digital_page_sections_owner_manage",
    "Providers view assigned projects",
    "marketing_provider_services_owner_manage",
    "Owners view their subscriptions",
  ];
  for (const name of policies) {
    const start = proposal.indexOf('CREATE POLICY "' + name + '"');
    assert.notEqual(start, -1, name + " must be recreated");
    const end = proposal.indexOf(";", start);
    const policy = proposal.slice(start, end);
    assert.match(policy, /mnty_is_marketing_provider_profile_owner/);
    assert.doesNotMatch(policy, /marketing_provider_profiles/);
  }
});
