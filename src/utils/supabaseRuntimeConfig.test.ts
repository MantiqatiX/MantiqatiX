import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_SUPABASE_PROJECT_REF,
  DEMO_SUPABASE_URL,
  getSupabaseProjectRef,
  resolveSupabaseUrl,
} from './supabaseRuntimeConfig';

test('DEMO runtime accepts only the isolated MantiqatiX DEMO Supabase project', () => {
  assert.equal(
    resolveSupabaseUrl({
      runtimeMode: 'demo',
      configuredUrl: `${DEMO_SUPABASE_URL}/`,
      fallbackUrl: 'https://moyhiluyhjsujhwlyeuu.supabase.co',
    }),
    DEMO_SUPABASE_URL,
  );
});

test('DEMO runtime fails closed when its Supabase URL is missing', () => {
  assert.equal(
    resolveSupabaseUrl({
      runtimeMode: 'demo',
      configuredUrl: '',
      fallbackUrl: 'https://moyhiluyhjsujhwlyeuu.supabase.co',
    }),
    '',
  );
});

test('DEMO runtime rejects a Production Supabase URL instead of falling back or connecting', () => {
  assert.equal(
    resolveSupabaseUrl({
      runtimeMode: 'demo',
      configuredUrl: 'https://moyhiluyhjsujhwlyeuu.supabase.co',
      fallbackUrl: 'https://moyhiluyhjsujhwlyeuu.supabase.co',
    }),
    '',
  );
});

test('DEMO runtime rejects insecure, credentialed, ported, or path-based URLs', () => {
  for (const configuredUrl of [
    `http://${DEMO_SUPABASE_PROJECT_REF}.supabase.co`,
    `https://user:pass@${DEMO_SUPABASE_PROJECT_REF}.supabase.co`,
    `https://${DEMO_SUPABASE_PROJECT_REF}.supabase.co:8443`,
    `${DEMO_SUPABASE_URL}/unexpected-path`,
    `${DEMO_SUPABASE_URL}/?redirect=https://example.com`,
  ]) {
    assert.equal(
      resolveSupabaseUrl({ runtimeMode: 'demo', configuredUrl }),
      '',
      configuredUrl,
    );
  }
});

test('non-DEMO runtimes retain the configured URL and existing Production fallback', () => {
  assert.equal(
    resolveSupabaseUrl({
      runtimeMode: 'production',
      configuredUrl: 'https://custom-project.supabase.co',
      fallbackUrl: 'https://moyhiluyhjsujhwlyeuu.supabase.co',
    }),
    'https://custom-project.supabase.co',
  );
  assert.equal(
    resolveSupabaseUrl({
      runtimeMode: 'production',
      configuredUrl: '',
      fallbackUrl: 'https://moyhiluyhjsujhwlyeuu.supabase.co',
    }),
    'https://moyhiluyhjsujhwlyeuu.supabase.co',
  );
});

test('project reference is derived from the actual configured URL', () => {
  assert.equal(getSupabaseProjectRef(DEMO_SUPABASE_URL), DEMO_SUPABASE_PROJECT_REF);
  assert.equal(getSupabaseProjectRef('https://moyhiluyhjsujhwlyeuu.supabase.co'), 'moyhiluyhjsujhwlyeuu');
  assert.equal(getSupabaseProjectRef('not a url'), '');
});
