import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSupabaseUserProfile, shouldShowNavbarLogin } from './supabaseUserProfile';

test('normalizes only display fields from Supabase Auth metadata', () => {
  const profile = normalizeSupabaseUserProfile({
    user_metadata: {
      full_name: '  Member Name  ',
      phone: '  +201000000000  ',
      role: 'SUPER_ADMIN',
      tenant_id: 'untrusted-tenant-value',
      permissions: ['all'],
    },
  });

  assert.deepEqual(profile, {
    fullName: 'Member Name',
    phone: '+201000000000',
  });
  assert.equal('role' in profile, false);
  assert.equal('tenant_id' in profile, false);
  assert.equal('permissions' in profile, false);
});

test('supports the common Google display-name metadata fallback', () => {
  assert.deepEqual(
    normalizeSupabaseUserProfile({ user_metadata: { name: '  Google User ' } }),
    { fullName: 'Google User' },
  );
});

test('rejects missing, malformed, array, and blank profile metadata', () => {
  assert.deepEqual(normalizeSupabaseUserProfile(null), {});
  assert.deepEqual(normalizeSupabaseUserProfile({ user_metadata: null }), {});
  assert.deepEqual(normalizeSupabaseUserProfile({ user_metadata: [] }), {});
  assert.deepEqual(normalizeSupabaseUserProfile({ user_metadata: { full_name: '  ', phone: 123 } }), {});
});


test('shows login only when there is neither an app role nor a Supabase identity', () => {
  assert.equal(shouldShowNavbarLogin('guest', undefined), true);
  assert.equal(shouldShowNavbarLogin('guest', null), true);
  assert.equal(shouldShowNavbarLogin('guest', '  '), true);
  assert.equal(shouldShowNavbarLogin('guest', 'supabase-user-1'), false);
  assert.equal(shouldShowNavbarLogin('customer', undefined), false);
  assert.equal(shouldShowNavbarLogin('subscriber', 'supabase-user-2'), false);
});
