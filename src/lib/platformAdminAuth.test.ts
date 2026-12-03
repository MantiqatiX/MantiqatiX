import test from 'node:test';
import assert from 'node:assert/strict';
import { isRegisteredPlatformAdminResult } from './platformAdminAuth';

test('accepts only literal true from the private platform-admin registry RPC', () => {
  assert.equal(isRegisteredPlatformAdminResult(true, null), true);
});

test('rejects false, truthy strings, arrays, objects, and missing results', () => {
  assert.equal(isRegisteredPlatformAdminResult(false, null), false);
  assert.equal(isRegisteredPlatformAdminResult('true', null), false);
  assert.equal(isRegisteredPlatformAdminResult([], null), false);
  assert.equal(isRegisteredPlatformAdminResult([{ role: 'SUPER_ADMIN' }], null), false);
  assert.equal(isRegisteredPlatformAdminResult({ is_admin: true }, null), false);
  assert.equal(isRegisteredPlatformAdminResult(null, null), false);
});

test('fails closed when the registry RPC returns an error', () => {
  assert.equal(isRegisteredPlatformAdminResult(true, new Error('RPC unavailable')), false);
});
