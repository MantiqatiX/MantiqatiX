import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../server.ts', import.meta.url), 'utf8');

test('legacy whole-state endpoints fail closed with 410 Gone', () => {
  assert.match(source, /app\\.get\\('\\/api\\/production-state', \\(_req, res\\) => res\\.status\\(410\\)/);
  assert.match(source, /app\\.post\\('\\/api\\/production-state', \\(_req, res\\) => res\\.status\\(410\\)/);
  assert.match(source, /app\\.post\\('\\/api\\/production\\/commit-all', \\(_req, res\\) => res\\.status\\(410\\)/);
});

test('legacy role-token endpoint never signs caller-controlled identity or privilege', () => {
  const routeStart = source.indexOf("app.post('/api/auth/session-token'");
  const routeEnd = source.indexOf("app.post('/api/auth/verify-token'", routeStart);
  assert.ok(routeStart >= 0 && routeEnd > routeStart, 'session-token route must exist and be bounded');
  const route = source.slice(routeStart, routeEnd);
  assert.match(route, /res\\.status\\(410\\)/);
  assert.doesNotMatch(route, /issueSignedSessionToken/);
  assert.doesNotMatch(route, /req\\.body/);
  assert.doesNotMatch(route, /super_admin/);
});
