import test from "node:test";
import assert from "node:assert/strict";
import { matchEmployeeInvitation, selectCurrentEmployeeLegalDocuments } from "./employee-legal-onboarding.ts";

test("matches only confirmed-email invitations and active employees linked to this Auth identity", () => {
  const rows = [
    { id: "1", email: "EMPLOYEE@example.com", status: "INVITED", user_id: null },
    { id: "2", email: "employee@example.com", status: "ACTIVE", user_id: "user-1" },
    { id: "3", email: "employee@example.com", status: "ACTIVE", user_id: "other-user" },
    { id: "4", email: "employee@example.com", status: "ENDED", user_id: null },
    { id: "5", email: "other@example.com", status: "INVITED", user_id: null },
  ];
  const result = matchEmployeeInvitation(rows, "user-1", "employee@example.com");
  assert.deepEqual(result.map((row) => row.id), ["1", "2"]);
});

test("selects only the latest effective published employee agreement and verifies exact consent hash", () => {
  const document = { id: "doc-1", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["EMPLOYEE"], sector_codes: [] };
  const versions = [
    { id: "v1", document_id: "doc-1", version_number: 1, status: "PUBLISHED", content: "old", content_hash: "a".repeat(64), published_at: "2026-01-01T00:00:00Z" },
    { id: "v2", document_id: "doc-1", version_number: 2, status: "PUBLISHED", content: "current", content_hash: "b".repeat(64), effective_at: "2026-11-01T00:00:00Z" },
    { id: "v3", document_id: "doc-1", version_number: 3, status: "DRAFT", content: "draft", content_hash: "c".repeat(64) },
  ];
  const requirements = [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", required: true, enabled: true }];
  const consents = [{ user_id: "user-1", document_id: "doc-1", document_version_id: "v2", consent_status: "ACCEPTED", content_hash: "a".repeat(64) }];
  const result = selectCurrentEmployeeLegalDocuments({
    requirements, documents: [document], versions, consents, userId: "user-1",
    businessSectors: [], now: "2026-12-04T00:00:00Z",
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].version.id, "v2");
  assert.equal(result[0].accepted, false);
});

test("does not return documents for disabled requirements, wrong audience or non-matching sector", () => {
  const doc = { id: "doc", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["OWNER"], sector_codes: ["HEALTH"] };
  const version = { id: "v1", document_id: "doc", version_number: 1, status: "PUBLISHED", content: "text", content_hash: "d".repeat(64) };
  const base = { documents: [doc], versions: [version], consents: [], userId: "user-1", businessSectors: ["RETAIL"], now: "2026-12-04T00:00:00Z" };
  assert.equal(selectCurrentEmployeeLegalDocuments({ ...base, requirements: [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", required: true, enabled: false }] }).length, 0);
  assert.equal(selectCurrentEmployeeLegalDocuments({ ...base, requirements: [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", required: true, enabled: true }] }).length, 0);
});

test("does not treat a different user, version or content hash as accepted", () => {
  const document = { id: "doc", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["ALL"], sector_codes: [] };
  const version = { id: "v1", document_id: "doc", version_number: 1, status: "PUBLISHED", content: "text", content_hash: "e".repeat(64) };
  const consent = { user_id: "other", document_id: "doc", document_version_id: "v1", consent_status: "ACCEPTED", content_hash: "e".repeat(64) };
  const result = selectCurrentEmployeeLegalDocuments({
    requirements: [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", required: true, enabled: true }],
    documents: [document], versions: [version], consents: [consent], userId: "user-1", businessSectors: [], now: "2026-12-04T00:00:00Z",
  });
  assert.equal(result[0].accepted, false);
});
