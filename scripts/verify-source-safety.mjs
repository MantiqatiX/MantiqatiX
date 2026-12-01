import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

const expectedProjectRef = 'moyhiluyhjsujhwlyeuu';
const wrongProjectRef = 'moyhiluyhjsujhwlyweuu';

for (const file of ['src/lib/supabaseClient.ts', '.env.example', 'server.ts']) {
  const source = read(file);
  assert.ok(source.includes(expectedProjectRef), `${file} must reference the verified Supabase project`);
  assert.ok(!source.includes(wrongProjectRef), `${file} contains the obsolete Supabase project reference`);
}

const sharedClient = read('src/lib/supabaseClient.ts');
assert.ok(!sharedClient.includes('SUPABASE_SERVICE_ROLE_KEY'),
  'A browser-importable shared client must never read a service-role key');
assert.ok(sharedClient.includes('VITE_SUPABASE_ANON_KEY'),
  'The shared client must use the public anon/publishable key');

const server = read('server.ts');
assert.ok(server.includes("if (process.env.NODE_ENV === 'production')"),
  'Production startup must validate server-side secrets');
assert.ok(server.includes('process.env.SESSION_JWT_SECRET.length < 64'),
  'Production sessions require a strong server-side signing secret');
assert.ok(server.includes('process.env.BACKUP_ENCRYPTION_SALT.length < 64'),
  'Production backups require a strong encryption salt');
const productionGuardStart = server.indexOf("if (process.env.NODE_ENV === 'production')");
const productionGuardEnd = server.indexOf('function buildDefaultProductionDb', productionGuardStart);
const productionGuard = server.slice(productionGuardStart, productionGuardEnd);
assert.ok(productionGuard.includes('R7_LOCAL_JSON_RUNTIME_NOT_APPROVED') &&
  productionGuard.includes('throw new Error'),
  'The legacy R7 JSON-backed server must refuse Production startup until migration and API authorization review are complete');

for (const [route, errorCode] of [
  ['/api/supabase/sync', 'LEGACY_SYNC_DISABLED'],
  ['/api/supabase/pull', 'LEGACY_PULL_DISABLED'],
]) {
  const routeIndex = server.indexOf(`app.post('${route}'`);
  assert.notEqual(routeIndex, -1, `Missing explicit legacy route disposition: ${route}`);
  const routeBlock = server.slice(routeIndex, server.indexOf('});', routeIndex) + 3);
  assert.ok(routeBlock.includes('status(410)'), `${route} must remain disabled until migration`);
  assert.ok(routeBlock.includes(errorCode), `${route} must return an explicit disabled reason`);
}

const catalogSyncIndex = server.indexOf('function syncCatalogProductsToSupabase(');
assert.notEqual(catalogSyncIndex, -1, 'Expected legacy catalog sync wrapper');
const catalogSyncBlock = server.slice(catalogSyncIndex, server.indexOf('\n  }', catalogSyncIndex));
assert.ok(catalogSyncBlock.includes('return;'),
  'Legacy local JSON catalog sync must remain disabled');
assert.ok(!catalogSyncBlock.includes('createClient('),
  'Legacy local JSON catalog sync must not instantiate a privileged Supabase client');

console.log('SOURCE_SAFETY=PASS');
