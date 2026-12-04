import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const sql=await readFile(new URL("./COMMISSION_RULE_MANAGEMENT_SCOPE_HARDENING.sql",import.meta.url),"utf8");
for(const name of ["mnty_commission_rule_drafts","preview_commission_rule_draft","preview_commission_rule_resolution"]){
 const s=sql.indexOf("CREATE OR REPLACE FUNCTION public."+name+"("),e=sql.indexOf("$function$;",s),body=sql.slice(s,e);
 assert.ok(s>=0&&e>s,"missing "+name);
 assert.ok(body.includes("SECURITY DEFINER"));
 assert.ok(body.includes("search_path TO ''"));
 assert.ok(!body.includes("SUPER_ADMIN"));
 assert.ok(!body.includes("full_control"));
}
const manageStart=sql.indexOf("CREATE OR REPLACE FUNCTION private.mnty_assert_commission_rule_manage_scope(");
const manage=sql.slice(manageStart,sql.indexOf("$function$;",manageStart));
assert.ok(manage.includes("public.mnty_is_registered_platform_admin()"));
assert.ok(manage.includes("v_action IN ('LIST','AUDIT')"));
assert.ok(manage.includes("v_scope='BUSINESS'"));
assert.ok(manage.includes("private.mnty_assert_commission_business_scope(p_tenant_id,v_business_id)"));
const scopeStart=sql.indexOf("CREATE OR REPLACE FUNCTION private.mnty_assert_commission_business_scope(");
const scope=sql.slice(scopeStart,sql.indexOf("$function$;",scopeStart));
assert.ok(scope.includes("(auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'false'"));
assert.ok(scope.includes("m.business_id=p_business_id"));
assert.ok(scope.includes("m.branch_id IS NULL"));
assert.ok(scope.includes("public.mnty_is_registered_platform_admin()"));
assert.ok(!scope.includes("SUPER_ADMIN"));
assert.doesNotMatch(sql,/DROP TABLE|TRUNCATE|DELETE FROM/i);
console.log("COMMISSION_RULE_MANAGEMENT_SCOPE=PASS");
