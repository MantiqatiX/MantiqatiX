import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const assetsDir = path.join(distDir, 'assets');

if (!fs.existsSync(path.join(distDir, '404.html'))) {
  throw new Error('PUBLIC_PAGES_404_MISSING: dist/404.html must be included in the GitHub Pages artifact.');
}
const fallbackHtml = fs.readFileSync(path.join(distDir, '404.html'), 'utf8');
if (!fallbackHtml.includes('window.location.replace') || !fallbackHtml.includes("canonicalPrefix = '/mantiqatiX/'")) {
  throw new Error('PUBLIC_PAGES_404_HANDLER_MISSING: the custom 404 must normalize the repository path.');
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('PUBLIC_PAGES_BUILD_MISSING: dist/index.html was not generated.');
}
if (!fs.existsSync(assetsDir)) {
  throw new Error('PUBLIC_PAGES_ASSETS_MISSING: dist/assets was not generated.');
}
for (const requiredAsset of ['manifest.json', 'sw.js']) {
  if (!fs.existsSync(path.join(distDir, requiredAsset))) {
    throw new Error(`PUBLIC_PAGES_PWA_ASSET_MISSING: dist/${requiredAsset} was not generated.`);
  }
}

const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
if (!html.includes('/mantiqatiX/assets/')) {
  throw new Error('PUBLIC_PAGES_BASE_PATH_INVALID: built assets must resolve under /mantiqatiX/.');
}
if (html.includes('/src/main.tsx')) {
  throw new Error('PUBLIC_PAGES_WRONG_ENTRY: the full demo application entry was not replaced.');
}
const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.json'), 'utf8'));
if (manifest.start_url !== './' || manifest.scope !== './' || manifest.id !== './') {
  throw new Error('PUBLIC_PAGES_MANIFEST_SCOPE_INVALID: manifest paths must remain relative to the project site.');
}
const serviceWorker = fs.readFileSync(path.join(distDir, 'sw.js'), 'utf8');
if (!serviceWorker.includes('self.registration.scope') || !serviceWorker.includes('mantiqatix-pwa-v14')) {
  throw new Error('PUBLIC_PAGES_SERVICE_WORKER_SCOPE_INVALID: expected scope-relative PWA cache logic is missing.');
}

const jsFiles = fs.readdirSync(assetsDir)
  .filter((name) => name.endsWith('.js'))
  .map((name) => path.join(assetsDir, name));
if (jsFiles.length === 0) {
  throw new Error('PUBLIC_PAGES_JS_MISSING: no JavaScript bundle was generated.');
}

const bundle = jsFiles.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
if (!bundle.includes('كل ما تبحث عنه من') || !bundle.includes('واجهة الدليل العام جاهزة') || !bundle.includes('دليل المجالات والقطاعات الاقتصادية')) {
  throw new Error('PUBLIC_PAGES_LANDING_MISSING: the public directory landing page or its closed-launch notice is absent from the bundle.');
}
if (!bundle.includes('PUBLIC_DIRECTORY_READ_ONLY') || !bundle.includes('public-catalog-directory')) {
  throw new Error('PUBLIC_PAGES_DIRECTORY_CLIENT_MISSING: the read-only public directory client is absent from the bundle.');
}

const publicDirectorySource = fs.readFileSync(path.resolve('src/lib/publicPagesDirectory.ts'), 'utf8');
if (!publicDirectorySource.includes('buildPublicDirectoryRequestHeaders') || publicDirectorySource.includes('Authorization:')) {
  throw new Error('PUBLIC_PAGES_REQUEST_HEADERS_INVALID: only an optional publishable apikey may be sent; never send a bearer or privileged credential.');
}
if (!publicDirectorySource.includes('VITE_PUBLIC_DIRECTORY_CORS_VERIFIED')) {
  throw new Error('PUBLIC_PAGES_CORS_VERIFICATION_GATE_MISSING: the independent CORS release flag is absent.');
}

const forbiddenPrivilegedMarkers = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'PAYMOB_SECRET_KEY',
  'SESSION_JWT_SECRET',
];
const leakedPrivilegedMarkers = forbiddenPrivilegedMarkers.filter((marker) => bundle.includes(marker));
if (leakedPrivilegedMarkers.length > 0) {
  throw new Error(
    'PUBLIC_PAGES_PRIVILEGED_SECRET_REFERENCE: privileged secret names were found in the public JavaScript bundle: ' +
    leakedPrivilegedMarkers.join(', ')
  );
}
if (!bundle.includes('sw.js') || !bundle.includes('serviceWorker')) {
  throw new Error('PUBLIC_PAGES_SERVICE_WORKER_REGISTRATION_MISSING: the public entry does not register the scoped service worker.');
}

const forbiddenDemoMarkers = [
  'biz_alnoor_pharmacy',
  'biz_horizon_coffee',
  'ahmed_horizon',
  'INITIAL_BUSINESSES',
  'INITIAL_SUBSCRIBERS',
];
const leakedMarkers = forbiddenDemoMarkers.filter((marker) => bundle.includes(marker));
if (leakedMarkers.length > 0) {
  throw new Error(
    'PUBLIC_PAGES_DEMO_DATA_LEAK: demo fixtures were found in the public JavaScript bundle: ' +
    leakedMarkers.join(', ')
  );
}

console.log(
  'PUBLIC_PAGES_BUILD=PASS; base path is correct; gated read-only directory client is present; demo fixtures and privileged secret references are absent.'
);
