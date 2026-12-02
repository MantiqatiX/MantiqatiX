import fs from 'node:fs';
import path from 'node:path';

const sourcePath = path.resolve('supabase/functions/public-catalog-directory/index.ts');
if (!fs.existsSync(sourcePath)) {
  throw new Error('PUBLIC_DIRECTORY_SOURCE_MISSING');
}
const source = fs.readFileSync(sourcePath, 'utf8');
const canonicalOrigin = 'https://mantiqatix.github.io';
const canonicalImageBase = 'https://mantiqatix.github.io/mantiqatiX/';
const legacyOrigin = 'https://islamnagy2022-eng.github.io';

if (!source.includes(`const CANONICAL_PUBLIC_ORIGIN = "${canonicalOrigin}";`)) {
  throw new Error('PUBLIC_DIRECTORY_CANONICAL_ORIGIN_MISSING');
}
if (!source.includes(`const IMAGE_PUBLIC_BASE = "${canonicalImageBase}";`)) {
  throw new Error('PUBLIC_DIRECTORY_IMAGE_BASE_MISMATCH');
}
if (!source.includes(`new Set([CANONICAL_PUBLIC_ORIGIN, "${legacyOrigin}"`)) {
  throw new Error('PUBLIC_DIRECTORY_ALLOWED_ORIGIN_SET_INVALID');
}
if (!source.includes('origin && allowedOrigins.has(origin) ? origin : CANONICAL_PUBLIC_ORIGIN')) {
  throw new Error('PUBLIC_DIRECTORY_CORS_FALLBACK_NOT_CANONICAL');
}
const legacyOccurrences = source.split(legacyOrigin).length - 1;
if (legacyOccurrences !== 1) {
  throw new Error('PUBLIC_DIRECTORY_LEGACY_HOST_MUST_ONLY_REMAIN_AS_COMPATIBILITY_ALIAS');
}
console.log('PUBLIC_DIRECTORY_PATHS=PASS; canonical Pages origin and image base verified; legacy host is alias only.');
