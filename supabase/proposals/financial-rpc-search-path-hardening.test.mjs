import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const sql = await readFile(new URL("./FINANCIAL_RPC_SEARCH_PATH_HARDENING.sql", import.meta.url), "utf8");

function functionSection(name) {
  const start = sql.indexOf("CREATE OR REPLACE FUNCTION public." + name + "(");
  assert.notEqual(start, -1, "missing function " + name);
  const end = sql.indexOf("$function$", start);
  assert.notEqual(end, -1, "missing function body " + name);
  const terminator = sql.indexOf("$function$", end + "$function$".length);
  assert.notEqual(terminator, -1, "missing function terminator " + name);
  return sql.slice(start, terminator + "$function$;".length);
}

test("proposal is review-only and non-destructive", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
});

test("assert_financial_membership pins search_path and retains caller identity validation", () => {
  const section = functionSection("assert_financial_membership");
  assert.match(section, /SECURITY DEFINER/);
  assert.match(section, /SET search_path TO ''/);
  assert.match(section, /auth\.uid\(\) IS NULL/);
  assert.match(section, /public\.user_memberships/);
  assert.match(section, /user_id = auth\.uid\(\)/);
  assert.match(section, /'ADMIN','SUPER_ADMIN','OWNER','BUSINESS_OWNER','ACCOUNTANT','FINANCE_MANAGER','FINANCE'/);
});

test("preview_commission_backend pins search_path and delegates to the financial membership guard", () => {
  const section = functionSection("preview_commission_backend");
  assert.match(section, /SECURITY DEFINER/);
  assert.match(section, /SET search_path TO ''/);
  assert.match(section, /public\.assert_financial_membership\(p_tenant_id\)/);
  assert.match(section, /public\.commission_rules/);
  assert.match(section, /INVALID_GROSS_AMOUNT/);
  assert.match(section, /COMMISSION_RULE_INVALID/);
});

test("both function definitions terminate and no grants or ownership are rewritten", () => {
  assert.equal((sql.match(/\$function\$/g) || []).length, 4);
  assert.match(functionSection("assert_financial_membership"), /\$function\$;\s*$/);
  assert.match(functionSection("preview_commission_backend"), /\$function\$;\s*$/);
  assert.doesNotMatch(sql, /\bGRANT\b|\bREVOKE\b|\bALTER FUNCTION\b/i);
});
