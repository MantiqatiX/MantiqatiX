import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmployeeLegalPending } from './employeeLegalConsent';

const valid = {
  success: true,
  pending: [{
    action_key: 'EMPLOYEE_ACTIVATION',
    required: true,
    enabled: true,
    accepted: false,
    document: { id: 'doc-1', document_type: 'EMPLOYEE_AGREEMENT', title: 'اتفاقية الموظف', status: 'PUBLISHED' },
    version: { id: 'ver-1', version_number: 1, content: 'نص الاتفاقية', content_hash: 'a'.repeat(64) },
  }],
};

test('normalizes only required enabled unaccepted legal documents', () => {
  const result = normalizeEmployeeLegalPending(valid);
  assert.equal(result.length, 1);
  assert.equal(result[0].documentType, 'EMPLOYEE_AGREEMENT');
  assert.equal(result[0].versionNumber, 1);
  assert.equal(result[0].contentHash, 'a'.repeat(64));
});

test('ignores already accepted and disabled requirements', () => {
  const result = normalizeEmployeeLegalPending({
    success: true,
    pending: [
      ...valid.pending,
      { ...valid.pending[0], accepted: true },
      { ...valid.pending[0], enabled: false, document: { ...valid.pending[0].document, id: 'doc-2' } },
    ],
  });
  assert.equal(result.length, 1);
});

test('rejects malformed center responses and invalid content hashes', () => {
  assert.throws(() => normalizeEmployeeLegalPending({ pending: [] }), /LEGAL_CENTER_INVALID_RESPONSE/);
  const malformed = structuredClone(valid);
  malformed.pending[0].version.content_hash = 'not-a-hash';
  assert.throws(() => normalizeEmployeeLegalPending(malformed), /LEGAL_CENTER_INVALID_DOCUMENT/);
});

test('blocks when an enabled requirement has no published effective document', () => {
  assert.throws(() => normalizeEmployeeLegalPending({
    success: true,
    eligible: true,
    pending: [],
    blockedRequirements: ['EMPLOYEE_AGREEMENT'],
  }), /LEGAL_DOCUMENT_NOT_PUBLISHED/);
});

test('deduplicates identical repeated document versions', () => {
  const result = normalizeEmployeeLegalPending({
    success: true,
    pending: [...valid.pending, ...valid.pending],
  });
  assert.equal(result.length, 1);
});

test('rejects conflicting duplicate payloads for the same document version', () => {
  const conflicting = structuredClone(valid);
  conflicting.pending.push({
    ...valid.pending[0],
    version: { ...valid.pending[0].version, content_hash: 'b'.repeat(64) },
  });
  assert.throws(() => normalizeEmployeeLegalPending(conflicting), /LEGAL_CENTER_INVALID_DOCUMENT/);
});
