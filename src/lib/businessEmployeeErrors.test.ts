import test from 'node:test';
import assert from 'node:assert/strict';
import { businessEmployeeErrorMessage } from './businessEmployeeErrors';

test('explains missing employee agreement consent without exposing raw database details', () => {
  const message = businessEmployeeErrorMessage(new Error('LEGAL_CONSENT_REQUIRED:EMPLOYEE_AGREEMENT:version-1'));
  assert.match(message, /قبول اتفاقية العمل/);
  assert.doesNotMatch(message, /version-1/);
});

test('explains missing published legal document and directs to legal administration', () => {
  const message = businessEmployeeErrorMessage('LEGAL_DOCUMENT_NOT_PUBLISHED:EMPLOYEE_AGREEMENT');
  assert.match(message, /غير منشورة/);
  assert.match(message, /مسؤول الاتفاقيات القانونية/);
});

test('does not misclassify actor and employee subject mismatch as a generic failure', () => {
  const message = businessEmployeeErrorMessage(new Error('LEGAL_AUTH_MISMATCH'));
  assert.match(message, /تعارض في هوية طلب التحقق القانوني/);
  assert.match(message, /مسؤول النظام/);
  assert.doesNotMatch(message, /اقبل الاتفاقية|قبول الاتفاقية/);
});

test('preserves existing employee authorization and scope guidance', () => {
  assert.match(businessEmployeeErrorMessage('BUSINESS_HR_FORBIDDEN'), /صلاحية إدارة فريق العمل/);
  assert.match(businessEmployeeErrorMessage('BRANCH_BUSINESS_MISMATCH'), /نطاق النشاط أو الفرع/);
});

test('uses a safe fallback for unknown errors', () => {
  assert.equal(businessEmployeeErrorMessage(null), 'تعذر إكمال العملية بسبب خطأ غير متوقع. حاول لاحقاً، وإذا استمرت المشكلة تواصل مع الدعم.');
  assert.equal(businessEmployeeErrorMessage(new Error('postgres internal relation secret_table')), 'تعذر إكمال العملية بسبب خطأ غير متوقع. حاول لاحقاً، وإذا استمرت المشكلة تواصل مع الدعم.');
});
