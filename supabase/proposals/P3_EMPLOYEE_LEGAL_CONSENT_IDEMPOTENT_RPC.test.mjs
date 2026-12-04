import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const sql = await readFile(new URL("./P3_EMPLOYEE_LEGAL_CONSENT_IDEMPOTENT_RPC.sql", import.meta.url), "utf8");

test("proposal is explicitly review-only and does not mutate production", () => {
  assert.match(sql, /REVIEW PROPOSAL ONLY/);
  assert.match(sql, /NOT A SUPABASE MIGRATION/);
});

test("serializes concurrent acceptance attempts on user/document/version", () => {
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /hashtextextended/);
  assert.match(sql, /p_user_id::text \|\| ':' \|\| p_document_id::text \|\| ':' \|\| p_document_version_id::text/);
});

test("revalidates confirmed identity and eligible employee roster", () => {
  assert.match(sql, /email_confirmed_at IS NOT NULL/);
  assert.match(sql, /email/);
  assert.match(sql, /business_id = p_business_id/);
  assert.match(sql, /public\.businesses AS b[\s\S]*?FOR SHARE/);
  const requirementRead = sql.slice(sql.indexOf("FOR v_req IN"), sql.indexOf("LOOP", sql.indexOf("FOR v_req IN")));
  assert.match(requirementRead, /public\\.legal_requirements AS r/);
  assert.doesNotMatch(requirementRead, /FOR SHARE/);
  assert.match(sql, /activation trigger remains the[\\s\\S]*?final authority/);
  assert.match(sql, /upper\(e\.status\) IN \('INVITED', 'ACTIVE'\)/);
  assert.match(sql, /e\.user_id IS NULL OR e\.user_id = p_user_id/);
  assert.match(sql, /FOR SHARE/);
  assert.match(sql, /octet_length\(coalesce\(p_device_info/);
  assert.match(sql, /length\(coalesce\(p_session_id/);
});

test("revalidates current effective employee agreement and content hash", () => {
  assert.match(sql, /legal_effective_version/);
  assert.match(sql, /EMPLOYEE_ACTIVATION/);
  assert.match(sql, /target_audience/);
  assert.match(sql, /content_hash/);
  const versionLockStart = sql.indexOf("FROM public.legal_document_versions AS v");
  const versionLockEnd = sql.indexOf("FOR SHARE;", versionLockStart);
  const documentLockStart = sql.indexOf("FROM public.legal_documents AS d", versionLockEnd);
  const documentLockEnd = sql.indexOf("FOR SHARE;", documentLockStart);
  assert.ok(versionLockStart >= 0 && versionLockEnd > versionLockStart);
  assert.ok(documentLockStart > versionLockEnd && documentLockEnd > documentLockStart);
  assert.match(sql.slice(versionLockStart, versionLockEnd + "FOR SHARE;".length), /p_document_version_id[\\s\\S]*FOR SHARE/);
  assert.match(sql.slice(documentLockStart, documentLockEnd + "FOR SHARE;".length), /p_document_id[\\s\\S]*FOR SHARE/);
  assert.doesNotMatch(sql, /FOR SHARE OF d, v/);
  assert.match(sql, /LEGAL_VERSION_NOT_CURRENT/);
});

test("returns existing acceptance without writing duplicate consent or audit rows", () => {
  assert.match(sql, /upper\(c\.account_type\) = 'EMPLOYEE'/);
  assert.match(sql, /already_accepted/);
  assert.match(sql, /SELECT c\.id, c\.content_hash, c\.consented_at/);
  const existingBranch = sql.slice(sql.indexOf("IF FOUND THEN"), sql.indexOf("INSERT INTO public.user_consents"));
  assert.doesNotMatch(existingBranch, /INSERT INTO/);
});

test("writes a consent and corresponding audit record only for a first acceptance", () => {
  assert.match(sql, /INSERT INTO public\.user_consents/);
  assert.match(sql, /INSERT INTO public\.consent_audit_log/);
  assert.match(sql, /extensions\.digest/);
  assert.match(sql, /'CONSENT_RECORDED'/);
});

test("limits execution to service_role", () => {
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.record_employee_legal_consent_idempotent/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.record_employee_legal_consent_idempotent/);
  assert.match(sql, /TO service_role/);
});
