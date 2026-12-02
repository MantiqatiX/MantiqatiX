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

const requiredLegacyAssets = [
  'public/legacy/activity/food.svg',
  'public/legacy/activity/medical.svg',
  'public/legacy/activity/pharmacy.svg',
  'public/legacy/activity/auto.svg',
  'public/legacy/activity/education.svg',
  'public/legacy/activity/fitness.svg',
  'public/legacy/activity/home.svg',
  'public/legacy/activity/real-estate.svg',
  'public/legacy/activity/travel.svg',
  'public/legacy/activity/digital.svg',
  'public/legacy/activity/labs.svg',
  'public/legacy/activities/food.svg',
  'public/legacy/activities/health.svg',
  'public/legacy/activities/auto.svg',
  'public/legacy/activities/fashion.svg',
  'public/legacy/activities/grocery.svg',
  'public/legacy/activities/marketing.svg',
  'public/legacy/activities/maintenance.svg',
];
const missingAssets = requiredLegacyAssets.filter((asset) => !fs.existsSync(path.resolve(asset)));
if (missingAssets.length) {
  throw new Error(`PUBLIC_DIRECTORY_DEFAULT_ASSETS_MISSING: ${missingAssets.join(', ')}`);
}

console.log('PUBLIC_DIRECTORY_PATHS=PASS; canonical origin, image base, legacy alias, and 18 default SVG assets verified.');
