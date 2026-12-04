import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./SHARED_PERMISSION_REGISTRY_HARDENING.sql", import.meta.url), "utf8");

test("proposal is review-only and non-destructive", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});

test("active membership helper rejects anonymous sessions and pins search_path", () => {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.mnty_active_membership(");
  const end = sql.indexOf("-- mnty_can:", start);
  const section = sql.slice(start, end);
  assert.match(section, /SET search_path TO ''/);
  assert.match(section, /auth\.uid\(\) IS NOT NULL/);
  assert.match(section, /is_anonymous/);
  assert.match(section, /m\.user_id = auth\.uid\(\)/);
  assert.match(section, /REVOKE ALL ON FUNCTION public\.mnty_active_membership[\s\S]*FROM anon/);
  assert.match(section, /GRANT EXECUTE ON FUNCTION public\.mnty_active_membership[\s\S]*TO authenticated/);
});

test("mnty_can uses the private registry for platform-root and excludes tenant SUPER_ADMIN metadata", () => {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public.mnty_can(");
  const section = sql.slice(start);
  assert.match(section, /SET search_path TO ''/);
  assert.match(section, /public\.mnty_is_registered_platform_admin\(\)/);
  assert.match(section, /upper\(m\.role\) <> 'SUPER_ADMIN'/);
  assert.doesNotMatch(section, /permissions->>'scope'|full_control/i);
  assert.match(section, /auth\.uid\(\) IS NOT NULL/);
  assert.match(section, /is_anonymous/);
  assert.match(section, /GRANT EXECUTE ON FUNCTION public\.mnty_can[\s\S]*TO authenticated/);
  assert.match(section, /REVOKE ALL ON FUNCTION public\.mnty_can[\s\S]*FROM anon/);
});

test("all existing non-root tenant role mappings remain present", () => {
  const section = sql.slice(sql.indexOf("CREATE OR REPLACE FUNCTION public.mnty_can("));
  for (const role of [
    "OWNER", "BUSINESS_OWNER", "ADMIN", "MANAGER", "FINANCE_MANAGER",
    "SERVICE_PROVIDER", "STAFF", "SUPPORT_MANAGER", "SUPPORT", "EMPLOYEE", "CUSTOMER",
  ]) {
    assert.ok(section.includes("when '" + role + "' then"), "missing permission mapping for " + role);
  }
});

test("both function definitions terminate correctly", () => {
  assert.match(sql, /mnty_active_membership[\s\S]*\$function\$;[\s\S]*mnty_can[\s\S]*\$function\$;/);
});
