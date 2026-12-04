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

test("selects the latest effective version across eligible documents and verifies exact consent hash", () => {
  const documents = [
    { id: "doc-old", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["EMPLOYEE"], sector_codes: [] },
    { id: "doc-current", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["EMPLOYEE"], sector_codes: [] },
  ];
  const versions = [
    { id: "v1", document_id: "doc-old", version_number: 1, status: "PUBLISHED", content: "old", content_hash: "a".repeat(64), published_at: "2026-01-01T00:00:00Z" },
    { id: "v2", document_id: "doc-current", version_number: 2, status: "PUBLISHED", content: "current", content_hash: "b".repeat(64), effective_at: "2026-11-01T00:00:00Z" },
    { id: "v3", document_id: "doc-current", version_number: 3, status: "DRAFT", content: "draft", content_hash: "c".repeat(64) },
  ];
  const requirements = [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", target_audience: "EMPLOYEE", required: true, enabled: true }];
  const consents = [{ user_id: "user-1", document_id: "doc-current", document_version_id: "v2", consent_status: "ACCEPTED", content_hash: "a".repeat(64) }];
  const result = selectCurrentEmployeeLegalDocuments({
    requirements, documents, versions, consents, userId: "user-1",
    businessContexts: [{ businessId: "business-1", sectorCode: "" }],
    now: "2026-12-04T00:00:00Z",
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].document.id, "doc-current");
  assert.equal(result[0].version.id, "v2");
  assert.equal(result[0].accepted, false);
});

test("uses each business sector independently and does not mix sector-specific agreements", () => {
  const documents = [
    { id: "health-doc", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["EMPLOYEE"], sector_codes: ["HEALTH"] },
    { id: "retail-doc", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["EMPLOYEE"], sector_codes: ["RETAIL"] },
  ];
  const versions = [
    { id: "health-v1", document_id: "health-doc", version_number: 1, status: "PUBLISHED", content: "health", content_hash: "a".repeat(64) },
    { id: "retail-v1", document_id: "retail-doc", version_number: 1, status: "PUBLISHED", content: "retail", content_hash: "b".repeat(64) },
  ];
  const result = selectCurrentEmployeeLegalDocuments({
    requirements: [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", target_audience: "EMPLOYEE", required: true, enabled: true }],
    documents, versions, consents: [], userId: "user-1",
    businessContexts: [
      { businessId: "health-business", sectorCode: "HEALTH" },
      { businessId: "retail-business", sectorCode: "RETAIL" },
    ],
    now: "2026-12-04T00:00:00Z",
  });
  assert.deepEqual(
    result.map((row) => [row.businessId, row.document.id]).sort(),
    [["health-business", "health-doc"], ["retail-business", "retail-doc"]],
  );
});

test("fails closed when the requirement audience is not employee or all", () => {
  const result = selectCurrentEmployeeLegalDocuments({
    requirements: [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", target_audience: "OWNER", required: true, enabled: true }],
    documents: [{ id: "doc", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["EMPLOYEE"], sector_codes: [] }],
    versions: [{ id: "v1", document_id: "doc", version_number: 1, status: "PUBLISHED", content: "text", content_hash: "c".repeat(64) }],
    consents: [], userId: "user-1",
    businessContexts: [{ businessId: "business-1", sectorCode: "" }],
    now: "2026-12-04T00:00:00Z",
  });
  assert.equal(result.length, 0);
});

test("does not fall back to an older version when the current version hash is invalid", () => {
  const result = selectCurrentEmployeeLegalDocuments({
    requirements: [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", target_audience: "EMPLOYEE", required: true, enabled: true }],
    documents: [{ id: "doc", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["ALL"], sector_codes: [] }],
    versions: [
      { id: "v1", document_id: "doc", version_number: 1, status: "PUBLISHED", content: "old", content_hash: "d".repeat(64) },
      { id: "v2", document_id: "doc", version_number: 2, status: "PUBLISHED", content: "new", content_hash: "bad-hash" },
    ],
    consents: [], userId: "user-1",
    businessContexts: [{ businessId: "business-1", sectorCode: "" }],
    now: "2026-12-04T00:00:00Z",
  });
  assert.equal(result.length, 0);
});

test("does not select a document for a different business sector", () => {
  const result = selectCurrentEmployeeLegalDocuments({
    requirements: [{ action_key: "EMPLOYEE_ACTIVATION", document_type: "EMPLOYEE_AGREEMENT", target_audience: "EMPLOYEE", required: true, enabled: true }],
    documents: [{ id: "doc", document_type: "EMPLOYEE_AGREEMENT", status: "PUBLISHED", target_audience: ["EMPLOYEE"], sector_codes: ["HEALTH"] }],
    versions: [{ id: "v1", document_id: "doc", version_number: 1, status: "PUBLISHED", content: "text", content_hash: "e".repeat(64) }],
    consents: [], userId: "user-1",
    businessContexts: [{ businessId: "retail-business", sectorCode: "RETAIL" }],
    now: "2026-12-04T00:00:00Z",
  });
  assert.equal(result.length, 0);
});
