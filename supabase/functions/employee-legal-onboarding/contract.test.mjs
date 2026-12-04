import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

test("requires a verified bearer identity and confirmed email", () => {
  assert.match(source, /Authorization/);
  assert.match(source, /auth\.getUser\(bearer\[1\]\)/);
  assert.match(source, /user\.email_confirmed_at/);
  assert.match(source, /user\.is_anonymous/);
});

test("proves employee eligibility from the confirmed email invitation, not browser identity", () => {
  assert.match(source, /matchEmployeeInvitation\(employeeRows, user\.id, email\)/);
  assert.match(source, /\.eq\("email", email\)/);
  assert.match(source, /\.in\("status", \["INVITED", "ACTIVE"\]\)/);
  assert.doesNotMatch(source, /p_user_id:\s*body\./);
});

test("selects effective employee documents separately for each eligible business", () => {
  assert.match(source, /businessContexts/);
  assert.match(source, /selectCurrentEmployeeLegalDocuments\(\{[\s\S]*businessContexts/);
  assert.match(source, /context\.businessId/);
  assert.match(source, /EMPLOYEE_BUSINESS_SCOPE_REQUIRED/);
  assert.match(source, /blockedRequirements/);
});

test("limits consent reads to the verified user and the current document set", () => {
  assert.match(source, /\.eq\("user_id", user\.id\)/);
  assert.match(source, /\.in\("document_id", documentIds\)/);
});

test("records only the verified user and the exact current employee document version", () => {
  assert.match(source, /String\(item\.document\.id\) === documentId/);
  assert.match(source, /String\(item\.version\.id\) === versionId/);
  assert.match(source, /p_user_id:\s*user\.id/);
  assert.match(source, /p_account_type:\s*"EMPLOYEE"/);
  assert.match(source, /p_business_id:\s*selected\.businessId/);
  assert.match(source, /record_employee_legal_consent_idempotent/);
  assert.doesNotMatch(source, /record_legal_consent_backend/);
  assert.doesNotMatch(source, /p_source:/);
  assert.doesNotMatch(source, /p_consent_status:/);
  assert.doesNotMatch(source, /p_agreement_id:/);
});

test("does not disclose raw database exception messages to the browser", () => {
  assert.match(source, /EMPLOYEE_LEGAL_ONBOARDING_FAILED/);
  assert.doesNotMatch(source, /json\(\{\s*error:\s*message/);
  assert.doesNotMatch(source, /json\(\{\s*error:\s*error\.message/);
});

test("bounds body size and restricts browser origins to an explicit allow-list", () => {
  assert.match(source, /EMPLOYEE_LEGAL_ALLOWED_ORIGINS/);
  assert.match(source, /byteLength > 16384/);
  assert.match(source, /JSON.stringify\(deviceInfo\)\)\.byteLength > 2048/);
  assert.match(source, /ORIGIN_NOT_ALLOWED/);
});
