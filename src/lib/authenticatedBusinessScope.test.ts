import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveExactBusinessScope } from './authenticatedBusinessScope';

const businesses = [
  { id: 'business-a', name: 'نشاط ألف' },
  { id: 'business-b', name: 'نشاط باء' },
];

test('returns only the business explicitly attached to the authenticated session', () => {
  assert.deepEqual(resolveExactBusinessScope(businesses, 'business-b'), businesses[1]);
});

test('does not fall back to the first local business when the session scope is missing', () => {
  assert.equal(resolveExactBusinessScope(businesses, null), null);
  assert.equal(resolveExactBusinessScope(businesses, undefined), null);
  assert.equal(resolveExactBusinessScope(businesses, ''), null);
});

test('does not fall back when the session business is absent from local state', () => {
  assert.equal(resolveExactBusinessScope(businesses, 'business-c'), null);
});

test('rejects duplicate local rows for the requested business instead of choosing one', () => {
  assert.equal(resolveExactBusinessScope([
    ...businesses,
    { id: 'business-b', name: 'نسخة متعارضة' },
  ], 'business-b'), null);
});

test('rejects malformed business collections', () => {
  assert.equal(resolveExactBusinessScope(null, 'business-a'), null);
  assert.equal(resolveExactBusinessScope(undefined, 'business-a'), null);
});
