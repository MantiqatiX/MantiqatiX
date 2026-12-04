import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const sql = await readFile(
  new URL("./SMM_BOOTSTRAP_CONSUMED_LATCH.sql", import.meta.url),
  "utf8",
);
const audit = await readFile(
  new URL("../../docs/PRODUCTION_SMM_BOOTSTRAP_CASCADE_AUDIT_20261203.md", import.meta.url),
  "utf8",
);

const functionStart = sql.indexOf("CREATE OR REPLACE FUNCTION public.smm_bootstrap_first_admin()");
assert.notEqual(functionStart, -1);
const functionEnd = sql.indexOf("$function$;", functionStart);
assert.notEqual(functionEnd, -1);
const body = sql.slice(functionStart, functionEnd + "$function$;".length);

test("proposal refuses to initialize without the audited existing SMM administrator", () => {
  assert.match(sql, /IF NOT EXISTS \(SELECT 1 FROM public\.smm_admins\)/);
  assert.match(sql, /SMM_BOOTSTRAP_LATCH_REQUIRES_EXISTING_ADMIN/);
  assert.match(sql, /Initialized consumed for the existing Production SMM administrator/);
});

test("bootstrap latch is a permanent singleton and has no Auth-user cascade dependency", () => {
  assert.match(sql, /CREATE TABLE IF NOT EXISTS smm_private\.smm_admin_bootstrap_latch/);
  assert.match(sql, /singleton boolean PRIMARY KEY DEFAULT true CHECK \(singleton = true\)/);
  assert.match(sql, /bootstrap_consumed boolean NOT NULL/);
  assert.doesNotMatch(sql, /REFERENCES\s+auth\.users/i);
  assert.doesNotMatch(sql, /REFERENCES\s+public\.smm_admins/i);
  assert.doesNotMatch(sql, /ON DELETE CASCADE/i);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /FROM PUBLIC, anon, authenticated, service_role/);
});

test("trigger function is SECURITY DEFINER with an empty search_path", () => {
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path = ''/);
  assert.match(body, /smm_private\.smm_admin_bootstrap_latch/);
  assert.match(body, /FROM public\.smm_admins/);
});

test("trigger serializes bootstrap using FOR UPDATE before checking administrator rows", () => {
  const lock = body.indexOf("FOR UPDATE");
  const registryCheck = body.indexOf("IF EXISTS (SELECT 1 FROM public.smm_admins)");
  const insert = body.indexOf("INSERT INTO public.smm_admins");
  assert.ok(lock > -1 && registryCheck > lock && insert > registryCheck);
});

test("missing or consumed latch fails closed and never resets from Auth deletion", () => {
  assert.match(body, /IF NOT FOUND OR v_consumed IS DISTINCT FROM false THEN\s+RETURN NEW/);
  assert.match(body, /bootstrap_consumed = true/);
  assert.doesNotMatch(body, /bootstrap_consumed\s*=\s*false/);
  assert.doesNotMatch(body, /DELETE FROM smm_private\.smm_admin_bootstrap_latch/i);
});

test("only explicit trigger invocation can run bootstrap; client execute remains revoked", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.smm_bootstrap_first_admin\(\)\s+FROM PUBLIC, anon, authenticated, service_role/);
  assert.doesNotMatch(sql, /GRANT EXECUTE ON FUNCTION public\.smm_bootstrap_first_admin/);
  assert.doesNotMatch(sql, /DROP TRIGGER|CREATE TRIGGER/i);
});

test("proposal preserves the live risk and requires isolated post-delete signup tests", () => {
  assert.match(audit, /ON DELETE CASCADE/);
  assert.match(audit, /next Auth user INSERT/);
  assert.match(audit, /Required tests before release/);
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
});
