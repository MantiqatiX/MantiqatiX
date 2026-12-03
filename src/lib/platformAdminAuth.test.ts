import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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

test('owner portal uses the private platform-admin registry RPC and fails closed for normal users', () => {
  const source = readFileSync(new URL('./catalogAdminClient.ts', import.meta.url), 'utf8');
  assert.match(source, /supabase\\.rpc\\('mnty_platform_admin_list_custom_roles'\\)/);
  assert.match(source, /isRegisteredPlatformAdminResult\\(platformAdminResult, platformAdminError\\)/);
  assert.doesNotMatch(source, /mnty_can_platform_admin/);
  assert.doesNotMatch(source, /if \\(platformAdminError\\) throw platformAdminError/);
});
