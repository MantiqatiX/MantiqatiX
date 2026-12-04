import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../server.ts', import.meta.url), 'utf8');

function routeBody(routePath, nextRoutePath) {
  const start = source.indexOf(routePath);
  const end = source.indexOf(nextRoutePath, start);
  assert.ok(start >= 0 && end > start, `expected bounded route ${routePath}`);
  return source.slice(start, end);
}

test('legacy whole-state APIs remain disabled', () => {
  const getState = routeBody(
    "app.get('/api/production-state'",
    "app.post('/api/production-state'",
  );
  const postState = routeBody(
    "app.post('/api/production-state'",
    "app.post('/api/production/commit-all'",
  );
  const commitAll = routeBody(
    "app.post('/api/production/commit-all'",
    "app.get('/api/businesses'",
  );

  for (const route of [getState, postState, commitAll]) {
    assert.match(route, /res\.status\(410\)/);
  }
  assert.doesNotMatch(getState + postState + commitAll, /ensureProductionDb|writeProductionDb/);
});

test('legacy session-token route cannot mint caller-selected identities or roles', () => {
  const route = routeBody(
    "app.post('/api/auth/session-token'",
    "app.post('/api/auth/verify-token'",
  );

  assert.match(route, /res\.status\(410\)/);
  assert.doesNotMatch(route, /issueSignedSessionToken|req\.body|super_admin|businessId|userId/);
});
