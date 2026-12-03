import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync('supabase/functions/catalog-platform-admin/index.ts', 'utf8');

assert.ok(source.includes('"https://mantiqatix.github.io"'),
  'Platform admin must allow the current canonical GitHub Pages origin');
assert.ok(!source.includes('islamnagy2022-eng.github.io'),
  'Platform admin must not retain the obsolete GitHub Pages origin');
assert.ok(source.includes('if (origin && !allowedOrigins.has(origin))'),
  'Platform admin must reject untrusted browser origins');
assert.ok(source.includes('auth.getUser(token)') &&
  source.includes('if (userError || !user || user.is_anonymous)'),
  'Platform admin must validate the bearer token with Supabase Auth');
assert.ok(source.includes('if (!platformMemberships.length)'),
  'Platform admin must require a verified platform membership');
assert.ok(source.includes('!isUuid(branchId)') &&
  !source.includes('safeBranch('),
  'Branch membership writes must validate branch UUIDs with the shared UUID helper');

assert.ok(source.includes('m.permissions?.scope === "PLATFORM" && m.permissions?.full_control === true'),
  'Platform admin must require full platform scope and control');
assert.ok(!source.includes('Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://'),
  'CORS must not fall back to an unrelated hard-coded origin');

console.log('CATALOG_PLATFORM_ADMIN_ORIGIN=PASS; canonical origin, denied origins and server-side platform authorization are enforced');
