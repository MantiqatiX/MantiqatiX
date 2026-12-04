import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const sql=await readFile(new URL("./MANTIGO_GLOBAL_ADMIN_GUARDS.sql",import.meta.url),"utf8");
function body(name){
 const start=sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
 assert.notEqual(start,-1,`missing ${name}`);
 const end=sql.indexOf("REVOKE ALL ON FUNCTION",start);
 assert.notEqual(end,-1,`missing grants following ${name}`);
 const definition=sql.slice(start,end).trimEnd();
 assert.ok(definition.endsWith("$function$;"),`missing SQL statement terminator for ${name}`);
 return definition;
}
for(const name of ["get_mantigo_admin_dashboard_backend","get_mantigo_admin_financial_report_backend","expire_stale_mantigo_rides_backend","settle_mantigo_captain_backend"]){
 test(`${name} requires private-registry platform-admin authority`,()=>{
  const f=body(name);
  assert.match(f,/public\.mnty_can_platform_admin\(\)/);
  assert.doesNotMatch(f,/FROM public\.user_memberships|from public\.user_memberships/);
  assert.match(f,/auth\.uid\(\)/);
  assert.match(f,/SET search_path TO ''/);
 });
}
test("open ride feed requires active verified available captain",()=>{
 const f=body("list_open_mantigo_rides_backend");
 assert.match(f,/p_user_id\s*<>\s*auth\.uid\(\)/);
 assert.match(f,/public\.mantigo_captain_profiles/);
 assert.match(f,/c\.status\s*=\s*'ACTIVE'/);
 assert.match(f,/c\.verification_status\s*=\s*'VERIFIED'/);
 assert.match(f,/c\.availability_status\s*=\s*'AVAILABLE'/);
 assert.match(f,/VERIFIED_AVAILABLE_CAPTAIN_REQUIRED/);
 assert.match(f,/SET search_path TO ''/);
});
test("all five functions revoke PUBLIC/anon and retain authenticated execution",()=>{
 for(const name of ["get_mantigo_admin_dashboard_backend","get_mantigo_admin_financial_report_backend","expire_stale_mantigo_rides_backend","settle_mantigo_captain_backend","list_open_mantigo_rides_backend"]){
  assert.ok(sql.includes(`REVOKE ALL ON FUNCTION public.${name}`+"("));
  const start=sql.indexOf(`REVOKE ALL ON FUNCTION public.${name}`+"(");
  const end=sql.indexOf(";",start);
  assert.match(sql.slice(start,end+1),/FROM PUBLIC/);
  const second=sql.indexOf(`REVOKE ALL ON FUNCTION public.${name}`+"(",end);
  const secondEnd=sql.indexOf(";",second);
  assert.match(sql.slice(second,secondEnd+1),/FROM anon/);
  const grant=sql.indexOf(`GRANT EXECUTE ON FUNCTION public.${name}`+"(");
  const grantEnd=sql.indexOf(";",grant);
  assert.match(sql.slice(grant,grantEnd+1),/TO authenticated/);
 }
});
test("proposal is explicitly not a deployable migration",()=>{
 assert.match(sql,/REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
 assert.match(sql,/328-row production migration history is reconciled/);
});

test("financial report matches the live MantiGO ledger column contract",()=>{
 const f=body("get_mantigo_admin_financial_report_backend");
 assert.match(f,/sum\(l\.gross_amount\)/);
 assert.match(f,/sum\(l\.commission_amount\)/);
 assert.match(f,/sum\(l\.captain_net_amount\)/);
 assert.doesNotMatch(f,/\bl\.(?:amount|captain_amount)\b/);
 assert.match(f,/INVALID_FINANCIAL_REPORT_RANGE/);
});
