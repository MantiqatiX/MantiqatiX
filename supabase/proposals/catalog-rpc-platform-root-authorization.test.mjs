import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./CATALOG_RPC_PLATFORM_ROOT_AUTHORIZATION_HARDENING.sql", import.meta.url), "utf8");

function functionSection(name) {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public." + name + "(");
  assert.notEqual(start, -1, "missing function " + name);
  const endMarker = sql.indexOf("$function$;", start);
  assert.notEqual(endMarker, -1, "missing function terminator for " + name);
  return sql.slice(start, endMarker + "$function$;".length);
}

test("proposal is review-only and contains no destructive database operations", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});

test("shared catalogue scope helper uses registry-only root authority and a non-anonymous identity", () => {
  const section = functionSection("mnty_catalog_business_write_scope");
  assert.match(section, /public\.mnty_is_registered_platform_admin\(\)/);
  assert.match(section, /auth\.jwt\(\)->>'is_anonymous'\) = 'false'/);
  assert.match(section, /SECURITY INVOKER/);
  assert.match(section, /SET search_path = ''/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\\.mnty_catalog_business_write_scope\\(character varying,uuid,character varying,boolean\\) FROM PUBLIC/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\\.mnty_catalog_business_write_scope\\(character varying,uuid,character varying,boolean\\) FROM anon/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\\.mnty_catalog_business_write_scope\\(character varying,uuid,character varying,boolean\\) FROM authenticated/);
  assert.doesNotMatch(section, /SUPER_ADMIN.*permissions|permissions.*SUPER_ADMIN/i);
});

test("scope helper mirrors server-side catalog write permission restrictions", () => {
  const section = functionSection("mnty_catalog_business_write_scope");
  for (const fragment of [
    "account_restricted",
    "catalog_write",
    "catalog_read_only",
    "modules",
    "CATALOG",
    "PROVIDER_OWNER",
    "PROVIDER_ADMIN",
    "BRANCH_MANAGER",
    "isFrozen",
    "paymentStatus",
  ]) assert.ok(section.includes(fragment), "missing permission/state rule: " + fragment);
  assert.match(section, /upper\(COALESCE\(business\.status,''\)\)='ACTIVE'/);
  assert.match(section, /COALESCE\(business\.settings->'bizcatalog'->'isFrozen','false'::jsonb\) <> 'true'::jsonb/);
  assert.match(section, /lower\(COALESCE\(business\.settings->'bizcatalog'->>'paymentStatus',''\)\) <> 'frozen'/);
  assert.match(section, /\?\| ARRAY\['create','update','approve','manage'\]/);
});

test("branch managers require an explicit matching branch and cannot inherit business-wide scope", () => {
  const section = functionSection("mnty_catalog_business_write_scope");
  assert.match(section, /membership\.branch_id IS NULL AND upper\(membership\.role::text\) NOT IN \('MANAGER','BRANCH_MANAGER'\)/);
  assert.match(section, /membership\.branch_id IS NOT NULL[\s\S]*p_branch_id IS NOT NULL[\s\S]*membership\.branch_id=p_branch_id/);
  assert.match(section, /upper\(membership\.role::text\) NOT IN \('MANAGER','BRANCH_MANAGER'\) OR p_allow_manager/);
});

test("business-wide role resolver delegates to the same scope and permission gate", () => {
  const section = functionSection("mnty_catalog_business_write_role");
  assert.match(section, /IS DISTINCT FROM 'false'/);
  assert.match(section, /public\.mnty_catalog_business_write_scope\(p_tenant_id,p_business_id,NULL,false\)/);
  assert.match(section, /public\.mnty_is_registered_platform_admin\(\)/);
  assert.match(section, /'OWNER','BUSINESS_OWNER','ADMIN'/);
  assert.match(section, /SET search_path = ''/);
});

const activeRpcNames = [
  "adjust_catalog_stock_backend",
  "create_catalog_warehouse_backend",
  "update_catalog_item_status_backend",
  "upsert_catalog_item_backend",
  "upsert_catalog_price_backend",
  "upsert_catalog_business_profile_backend",
  "upsert_catalog_settings_backend",
];

for (const name of activeRpcNames) {
  test(name + " uses hardened shared authorization", () => {
    const section = functionSection(name);
    assert.match(section, /SECURITY DEFINER/);
    assert.match(section, /SET search_path TO ''/);
    assert.match(section, /IS DISTINCT FROM 'false'/);
    assert.match(section, /public\.mnty_catalog_business_write_(?:scope|role)\(/);
    assert.doesNotMatch(section, /permissions->>'scope'|full_control/i);
    assert.doesNotMatch(section, /upper\(m\.role(?::text)?\)\s*=\s*'SUPER_ADMIN'/i);
  });
}

test("disabled combined item-price RPC cannot bypass the catalog-admin 503 gate", () => {
  assert.match(sql, /to_regprocedure\([\s\S]*upsert_catalog_item_and_price_backend/);
  assert.match(sql, /REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /IF v_signature IS NOT NULL THEN[\s\S]*pg_catalog\.format/);
  assert.doesNotMatch(sql, /CREATE OR REPLACE FUNCTION public\.upsert_catalog_item_and_price_backend/);
  assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\.upsert_catalog_item_and_price_backend/);
});

test("the seven existing active RPCs retain authenticated execution and no public grants are added", () => {
  for (const name of activeRpcNames) {
    assert.doesNotMatch(sql, new RegExp("REVOKE ALL ON FUNCTION public\\." + name + "\\([^;]*FROM authenticated"));
    assert.doesNotMatch(sql, new RegExp("GRANT EXECUTE ON FUNCTION public\\." + name + "\\([^;]*TO PUBLIC"));
  }
});
