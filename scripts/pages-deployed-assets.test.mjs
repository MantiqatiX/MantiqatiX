import test from "node:test";
import assert from "node:assert/strict";
import { extractBuiltAssets } from "./pages-deployed-assets.mjs";

const builtHtml = `<!doctype html>
<html><head>
<script type="module" crossorigin src="/mantiqatiX/assets/index-AbCd1234.js"></script>
<link rel="stylesheet" crossorigin href="/mantiqatiX/assets/index-XyZ987.css">
</head><body><div id="root"></div></body></html>`;

test("accepts Vite-built JavaScript and CSS under the GitHub Pages project path", () => {
  assert.deepEqual(extractBuiltAssets(builtHtml), {
    scripts: ["/mantiqatiX/assets/index-AbCd1234.js"],
    stylesheets: ["/mantiqatiX/assets/index-XyZ987.css"],
  });
});

test("rejects the source TSX entry that caused the live boot failure", () => {
  const html = '<script type="module" src="/src/main.tsx"></script>';
  assert.throws(() => extractBuiltAssets(html), /PAGES_SERVING_SOURCE_TSX_INSTEAD_OF_BUILD/);
});

test("rejects unresolved Vite base placeholders", () => {
  assert.throws(() => extractBuiltAssets('<img src="%BASE_URL%logo.png">'), /PAGES_BASE_URL_PLACEHOLDER_UNRESOLVED/);
});

test("rejects root-origin assets that escape the project base", () => {
  const html = '<script type="module" src="/assets/index.js"></script><link rel="stylesheet" href="/assets/index.css">';
  assert.throws(() => extractBuiltAssets(html), /PAGES_SCRIPT_OUTSIDE_PROJECT_ASSETS/);
});

test("rejects a missing built stylesheet", () => {
  assert.throws(() => extractBuiltAssets('<script type="module" src="/mantiqatiX/assets/index.js"></script>'), /PAGES_BUILT_STYLESHEET_MISSING/);
});
