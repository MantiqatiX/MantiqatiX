import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./CATALOG_RPC_PLATFORM_ROOT_AUTHORIZATION_HARDENING.sql", import.meta.url), "utf8");
const activeFunctions = [
  "adjust_catalog_stock_backend",
  "create_catalog_warehouse_backend",
  "update_catalog_item_status_backend",
  "upsert_catalog_item_backend",
  "upsert_catalog_price_backend",
  "upsert_catalog_business_profile_backend",
  "upsert_catalog_settings_backend",
];

test("proposal remains review-only and contains no destructive data operations", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});

test("scope helper trusts the private platform registry and active business/branch memberships", () => {
  assert.match(sql, /public\.mnty_is_registered_platform_admin\(\)/);
  assert.match(sql, /auth\.jwt\(\)->>'is_anonymous'\) = 'false'/);
  assert.match(sql, /SECURITY INVOKER/);
  assert.match(sql, /SET search_path = ''/);
  assert.match(sql, /membership\.tenant_id=p_tenant_id/);
  assert.match(sql, /membership\.business_id=p_business_id/);
  assert.match(sql, /membership\.branch_id=p_branch_id/);
  assert.match(sql, /upper\(membership\.role::text\)<>'MANAGER' AND membership\.branch_id IS NULL/);
  assert.match(sql, /membership\.branch_id IS NOT NULL AND p_branch_id IS NOT NULL AND membership\.branch_id=p_branch_id/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_catalog_business_write_scope[\s\S]*FROM authenticated/);
});

test("business-wide role resolver uses the registry rather than tenant role metadata", () => {
  assert.match(sql, /auth\.jwt\(\)->>'is_anonymous'\) IS DISTINCT FROM 'false'/);
  assert.match(sql, /WHEN public\.mnty_is_registered_platform_admin\(\) THEN 'SUPER_ADMIN'/);
  assert.match(sql, /membership\.branch_id IS NULL/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.mnty_catalog_business_write_role[\s\S]*FROM authenticated/);
});

for (const name of activeFunctions) {
  test(name + " uses registry-backed authorization, empty search_path and terminated SQL", () => {
    const start = sql.indexOf("CREATE OR REPLACE FUNCTION public." + name + "(");
    assert.notEqual(start, -1);
    const nextSignature = sql.indexOf("\n-- Live signature:", start + 10);
    const revoke = sql.indexOf("\nREVOKE ALL ON FUNCTION public.upsert_catalog_item_and_price_backend", start);
    const ends = [nextSignature, revoke].filter((value) => value >= 0);
    const end = ends.length ? Math.min(...ends) : sql.length;
    const section = sql.slice(start, end);
    assert.match(section, /SET search_path TO ''/);
    assert.match(section, /IS DISTINCT FROM 'false'/);
    assert.match(section, /public\.mnty_catalog_business_write_(?:scope|role)\(/);
    assert.doesNotMatch(section, /permissions->>'scope'|full_control/i);
    assert.doesNotMatch(section, /upper\(m\.role(?::text)?\)\s*=\s*'SUPER_ADMIN'/i);
    assert.match(section, /\$function\$;\s*$/);
  });
}

test("stock global-warehouse scope is registry-backed", () => {
  assert.match(sql, /SELECT public\.mnty_catalog_business_write_scope\(p_tenant_id, p_business_id, NULL, false\) INTO v_broad_scope/);
});

test("disabled combined item-price RPC is conditionally revoked when present", () => {
  assert.match(sql, /to_regprocedure\\([\\s\\S]*upsert_catalog_item_and_price_backend/);
  assert.match(sql, /REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /IF v_signature IS NOT NULL THEN[\\s\\S]*pg_catalog\\.format/);
  assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\\.upsert_catalog_item_and_price_backend/);
});
