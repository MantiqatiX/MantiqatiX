import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Unit-test the redirect handler independently of GitHub's routing layer.
// GitHub Pages project sites do not route a differently-cased leading repository
// slug to this repository's 404.html; the deploy workflow separately checks the
// canonical site URL and that the custom 404 fallback is actually deployed.

const html = readFileSync(new URL('../public/404.html', import.meta.url), 'utf8');
const scriptStart = html.indexOf('<script>');
const scriptEnd = html.indexOf('</script>', scriptStart + '<script>'.length);

assert.ok(scriptStart >= 0 && scriptEnd > scriptStart, 'public/404.html must contain the case-normalization script');

const redirectScript = html.slice(scriptStart + '<script>'.length, scriptEnd);

function redirectFor(pathname, search = '', hash = '') {
  let redirectedTo = null;
  const window = {
    location: {
      pathname,
      search,
      hash,
      replace(value) {
        redirectedTo = value;
      },
    },
    addEventListener() {},
  };

  runInNewContext(redirectScript, {window});
  return redirectedTo;
}

const cases = [
  {
    name: 'all-uppercase project path',
    path: '/MANTIQATIX/',
    expected: '/mantiqatiX/',
  },
  {
    name: 'mixed-case project path',
    path: '/MantiqatiX/',
    expected: '/mantiqatiX/',
  },
  {
    name: 'lowercase project path',
    path: '/mantiqatix/',
    expected: '/mantiqatiX/',
  },
  {
    name: 'case normalization preserves nested route, query, and hash',
    path: '/mANTiQAtiX/catalog/coffee/',
    search: '?item=42&source=share',
    hash: '#details',
    expected: '/mantiqatiX/catalog/coffee/?item=42&source=share#details',
  },
  {
    name: 'missing trailing slash is normalized',
    path: '/MANTIQATIX',
    expected: '/mantiqatiX/',
  },
  {
    name: 'canonical path is left unchanged',
    path: '/mantiqatiX/',
    expected: null,
  },
  {
    name: 'unrelated path is left unchanged',
    path: '/another-project/',
    expected: null,
  },
  {
    name: 'similar but different project path is not rewritten',
    path: '/mantiqatiX-extra/',
    expected: null,
  },
];

for (const testCase of cases) {
  assert.equal(
    redirectFor(testCase.path, testCase.search ?? '', testCase.hash ?? ''),
    testCase.expected,
    testCase.name,
  );
  console.log('PASS:', testCase.name);
}

console.log(`Verified ${cases.length} redirect-handler logic cases (unit-level; not alternate leading-slug routing).`);
