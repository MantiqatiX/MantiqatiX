import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const sql = await readFile(new URL("./SECURITY_DEFINER_SEARCH_PATH_HARDENING.sql", import.meta.url), "utf8");

const cases = [
  ["admin_create_global_ad", "admin_create_global_ad(character varying,text,text,timestamp with time zone,timestamp with time zone)"],
  ["fulfill_digital_page_publish", "fulfill_digital_page_publish(uuid,uuid,uuid)"],
  ["review_mantigo_captain_application", "review_mantigo_captain_application(uuid,uuid,text,text,text,text,jsonb)"],
  ["set_mantigo_financial_config_backend", "set_mantigo_financial_config_backend(uuid,numeric,text)"],
];
function getBody(name) {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}(`);
  assert.notEqual(start, -1, `missing ${name}`);
  const end = sql.indexOf("REVOKE ALL ON FUNCTION", start);
  assert.notEqual(end, -1, `missing ACL statements after ${name}`);
  const definition = sql.slice(start, end).trimEnd();
  assert.ok(definition.endsWith(";$function$;"), `missing SQL statement terminator for ${name}`);
  return definition;
}
for (const [name] of cases) {
  test(`${name} keeps registry authorization and pins an empty search_path`, () => {
    const body = getBody(name);
    assert.match(body, /SECURITY DEFINER/);
    assert.match(body, /SET search_path TO ''/);
    assert.match(body, /public\.mnty_can_platform_admin\(\)/);
    assert.match(body, /auth\.uid\(\)/);
    assert.doesNotMatch(body, /SET search_path TO 'public'/);
  });
}
test("four functions preserve authenticated-only browser execution", () => {
  for (const [name, signature] of cases) {
    assert.ok(sql.includes(`REVOKE ALL ON FUNCTION public.${signature} FROM PUBLIC;`), name);
    assert.ok(sql.includes(`REVOKE ALL ON FUNCTION public.${signature} FROM anon;`), name);
    assert.ok(sql.includes(`GRANT EXECUTE ON FUNCTION public.${signature} TO authenticated;`), name);
  }
  assert.match(sql, /service_role EXECUTE = false/);
});
test("proposal is not in the automatic migration path", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /migration-history reconciliation and staging tests/);
});
