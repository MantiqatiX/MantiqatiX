import test from 'node:test';
import assert from 'node:assert/strict';
import { isRegisteredPlatformAdminResult } from './platformAdminAuth';

test('accepts a successful array response from the deployed private-registry RPC', () => {
  assert.equal(isRegisteredPlatformAdminResult([], null), true);
  assert.equal(isRegisteredPlatformAdminResult([{ role_key: 'CUSTOM_ROLE' }], null), true);
});

test('rejects false, strings, objects, and missing results', () => {
  assert.equal(isRegisteredPlatformAdminResult(false, null), false);
  assert.equal(isRegisteredPlatformAdminResult('true', null), false);
  assert.equal(isRegisteredPlatformAdminResult({ is_admin: true }, null), false);
  assert.equal(isRegisteredPlatformAdminResult(null, null), false);
  assert.equal(isRegisteredPlatformAdminResult(undefined, null), false);
});

test('fails closed for all registry RPC errors', () => {
  assert.equal(isRegisteredPlatformAdminResult([], new Error('PLATFORM_ADMIN_REQUIRED')), false);
  assert.equal(isRegisteredPlatformAdminResult([{ role_key: 'CUSTOM_ROLE' }], new Error('RPC unavailable')), false);
});
