import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P3_EMPLOYEE_ACTIVATION_LEGAL_GATE.sql", import.meta.url), "utf8");

function bodyBetween(startMarker, endMarker) {
  const start = sql.indexOf(startMarker);
  assert.notEqual(start, -1, `missing source marker: ${startMarker}`);
  const end = sql.indexOf(endMarker, start);
  assert.notEqual(end, -1, `missing source boundary: ${endMarker}`);
  return sql.slice(start, end);
}

test("proposal is explicitly non-deployable until migration provenance and staging are verified", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY — NOT A SUPABASE MIGRATION/);
  assert.match(sql, /Do not apply until the full Production migration history is reconciled/);
});

test("consent helper is private SECURITY DEFINER with an empty search_path", () => {
  const helper = bodyBetween(
    "CREATE OR REPLACE FUNCTION private.legal_assert_employee_activation_consent(",
    "REVOKE ALL ON FUNCTION private.legal_assert_employee_activation_consent"
  );
  assert.match(helper, /SECURITY DEFINER/);
  assert.match(helper, /SET search_path TO ''/);
  assert.match(helper, /public\.legal_requirements/);
  assert.match(helper, /public\.legal_effective_version/);
  assert.match(helper, /public\.user_consents/);
  assert.match(helper, /action_key = 'EMPLOYEE_ACTIVATION'/);
  assert.match(helper, /enabled IS TRUE/);
  assert.match(helper, /required IS TRUE/);
  assert.match(helper, /c\.content_hash = v_doc\.content_hash/);
  assert.match(helper, /p_business_id IS NULL/);
  assert.match(helper, /LEGAL_BUSINESS_SCOPE_REQUIRED/);
  assert.match(helper, /target_audience/);
  assert.match(helper, /LEGAL_REQUIREMENT_AUDIENCE_MISMATCH/);
  assert.match(helper, /LEGAL_DOCUMENT_AUDIENCE_MISMATCH/);
  assert.match(helper, /target_audience @> ARRAY\[\x27EMPLOYEE\x27\]::text\[\]/);
  assert.doesNotMatch(helper, /auth\.uid\(\)/);
  assert.doesNotMatch(helper, /v_audience/);
});

test("private consent helper is not executable by browser or service roles", () => {
  for (const role of ["PUBLIC", "anon", "authenticated", "service_role"]) {
    assert.match(
      sql,
      new RegExp(`REVOKE ALL ON FUNCTION private\\.legal_assert_employee_activation_consent\\(uuid, uuid\\) FROM ${role};`)
    );
  }
});

test("trigger function uses an empty search_path and never calls actor-bound legal_assert_action", () => {
  const triggerFn = bodyBetween(
    "CREATE OR REPLACE FUNCTION public.legal_gate_employee_activation()",
    "DROP TRIGGER IF EXISTS trg_legal_employee_activation"
  );
  assert.match(triggerFn, /SECURITY DEFINER/);
  assert.match(triggerFn, /SET search_path TO ''/);
  assert.match(triggerFn, /private\.legal_assert_employee_activation_consent\(/);
  assert.doesNotMatch(triggerFn, /public\.legal_assert_action\(/);
});

test("activation gate covers first INSERT and status or role activation transitions", () => {
  const triggerFn = bodyBetween(
    "CREATE OR REPLACE FUNCTION public.legal_gate_employee_activation()",
    "DROP TRIGGER IF EXISTS trg_legal_employee_activation"
  );
  assert.match(triggerFn, /TG_OP = 'INSERT'/);
  assert.match(triggerFn, /OLD\.status IS DISTINCT FROM NEW\.status/);
  assert.match(triggerFn, /OLD\.role/);
  assert.match(triggerFn, /NEW\.status = 'ACTIVE'/);
  assert.match(triggerFn, /IN \('EMPLOYEE', 'STAFF'\)/);
  assert.match(
    sql,
    /CREATE TRIGGER trg_legal_employee_activation\s+BEFORE INSERT OR UPDATE OF status, role\s+ON public\.user_memberships/
  );
});

test("proposal does not silently turn on the disabled employee agreement requirement", () => {
  assert.doesNotMatch(sql, /UPDATE\s+public\.legal_requirements/i);
  assert.doesNotMatch(sql, /SET\s+enabled\s*=\s*true/i);
});
