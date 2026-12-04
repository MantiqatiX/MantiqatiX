import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const sql = await readFile(new URL("./COMMISSION_PREVIEW_BUSINESS_SCOPE_HARDENING.sql", import.meta.url), "utf8");
const hs = sql.indexOf("CREATE OR REPLACE FUNCTION private.mnty_assert_commission_business_scope(");
const he = sql.indexOf("$function$;", hs);
const helper = sql.slice(hs, he);
const ps = sql.indexOf("CREATE OR REPLACE FUNCTION public.preview_commission_backend(");
const pe = sql.indexOf("$function$;", ps);
const preview = sql.slice(ps, pe);
assert.ok(hs >= 0 && he > hs && ps >= 0 && pe > ps);
for (const fragment of [
  "auth.uid() IS NULL",
  "(auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'false'",
  "public.mnty_is_registered_platform_admin()",
  "m.business_id IS NULL",
  "m.branch_id IS NULL",
  "m.business_id = p_business_id",
  "FINANCE_BUSINESS_SCOPE_DENIED",
]) assert.ok(helper.includes(fragment), "missing scope contract: " + fragment);
assert.ok(helper.includes("('OWNER','ADMIN','ACCOUNTANT','FINANCE_MANAGER','FINANCE')"));
assert.ok(helper.includes("('BUSINESS_OWNER','OWNER','ADMIN','ACCOUNTANT','FINANCE_MANAGER','FINANCE')"));
assert.ok(!helper.includes("SUPER_ADMIN"));
assert.ok(!helper.includes("'MANAGER'"));
assert.ok(preview.includes("SECURITY DEFINER"));
assert.ok(preview.includes("SET search_path TO ''"));
assert.ok(preview.includes("PERFORM private.mnty_assert_commission_business_scope(p_tenant_id, p_business_id)"));
assert.ok(!preview.includes("assert_financial_membership"));
assert.ok(preview.includes("public.commission_rules"));
assert.ok(preview.includes("'commission_amount'"));
assert.ok(preview.includes("'provider_net_amount'"));
assert.ok(sql.includes("REVOKE ALL ON FUNCTION private.mnty_assert_commission_business_scope(character varying, uuid) FROM authenticated"));
assert.ok(!sql.includes("REVOKE ALL ON FUNCTION public.preview_commission_backend"));
assert.ok(!sql.includes("GRANT EXECUTE ON FUNCTION public.preview_commission_backend"));
assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM/i);
assert.ok(sql.trimStart().startsWith("BEGIN;"));
assert.ok(sql.trimEnd().endsWith("COMMIT;"));
console.log("COMMISSION_PREVIEW_BUSINESS_SCOPE=PASS");
