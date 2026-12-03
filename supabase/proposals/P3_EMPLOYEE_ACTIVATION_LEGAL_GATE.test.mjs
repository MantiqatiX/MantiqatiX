import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P3_EMPLOYEE_ACTIVATION_LEGAL_GATE.sql", import.meta.url), "utf8");

function functionBody(signature, nextMarker) {
  const start = sql.indexOf(signature);
  assert.notEqual(start, -1, `missing function: ${signature}`);
  const end = sql.indexOf(nextMarker, start);
  assert.notEqual(end, -1, `missing boundary after: ${signature}`);
  return sql.slice(start, end);
}

test("proposal is explicitly review-only and outside the migration path", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /Do not apply until the full Production migration history is reconciled/);
});

test("subject-consent helper is private, SECURITY DEFINER and pins an empty search_path", () => {
  const body = functionBody(
    "CREATE OR REPLACE FUNCTION private.legal_assert_employee_activation_consent(",
    "REVOKE ALL ON FUNCTION private.legal_assert_employee_activation_consent"
  );
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path TO ''/);
  assert.match(body, /public\.legal_requirements/);
  assert.match(body, /public\.legal_effective_version/);
  assert.match(body, /public\.user_consents/);
  assert.ok(body.includes("action_key = 'EMPLOYEE_ACTIVATION'"));
  assert.doesNotMatch(body, /auth\.uid\(\)/);
});

test("subject-consent helper is not executable by browser or service roles", () => {
  for (const role of ["PUBLIC", "anon", "authenticated", "service_role"]) {
    assert.match(
      sql,
      new RegExp(`REVOKE ALL ON FUNCTION private\\.legal_assert_employee_activation_consent\\(uuid, uuid\\) FROM ${role};`)
    );
  }
});

test("trigger uses an empty search_path and calls the subject helper, not actor-bound public helper", () => {
  const body = functionBody(
    "CREATE OR REPLACE FUNCTION public.legal_gate_employee_activation()",
    "DROP TRIGGER IF EXISTS trg_legal_employee_activation"
  );
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path TO ''/);
  assert.match(body, /private\.legal_assert_employee_activation_consent\(/);
  assert.doesNotMatch(body, /public\.legal_assert_action\(/);
  assert.match(body, /TG_OP = 'INSERT'/);
  assert.match(body, /OLD\.status IS DISTINCT FROM NEW\.status/);
  assert.match(body, /OLD\.role/);
});

test("activation trigger covers first INSERT and role/status activation transitions", () => {
  assert.match(
    sql,
    /CREATE TRIGGER trg_legal_employee_activation\s+BEFORE INSERT OR UPDATE OF status, role\s+ON public\.user_memberships/
  );
  assert.match(sql, /EXECUTE FUNCTION public\.legal_gate_employee_activation\(\)/);
});
