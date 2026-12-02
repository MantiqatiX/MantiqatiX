import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const assetsDir = path.join(distDir, 'assets');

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

const jsFiles = fs.readdirSync(assetsDir)
  .filter((name) => name.endsWith('.js'))
  .map((name) => path.join(assetsDir, name));
if (jsFiles.length === 0) {
  throw new Error('PUBLIC_PAGES_JS_MISSING: no JavaScript bundle was generated.');
}

const bundle = jsFiles.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
if (!bundle.includes('الدليل العام قيد التجهيز')) {
  throw new Error('PUBLIC_PAGES_GATE_MISSING: the public launch gate is absent from the bundle.');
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
  'PUBLIC_PAGES_BUILD=PASS; base path is correct; launch gate is present; known demo fixture markers are absent.'
);
