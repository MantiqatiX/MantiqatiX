import { extractBuiltAssets } from "./pages-deployed-assets.mjs";

const pageUrl = process.env.PAGE_URL;
if (!pageUrl) throw new Error("PAGE_URL_REQUIRED");

const page = new URL(pageUrl);
const htmlResponse = await fetch(page, { redirect: "follow", cache: "no-store" });
if (!htmlResponse.ok) {
  throw new Error(`PAGES_HTML_HTTP_${htmlResponse.status}`);
}
const html = await htmlResponse.text();
const { scripts, stylesheets } = extractBuiltAssets(html, page.pathname.endsWith("/") ? page.pathname : `${page.pathname}/`);

for (const assetPath of [...scripts, ...stylesheets]) {
  const assetUrl = new URL(assetPath, page.origin);
  const response = await fetch(assetUrl, { redirect: "follow", cache: "no-store" });
  if (!response.ok) {
    throw new Error(`PAGES_ASSET_HTTP_${response.status}: ${assetUrl.pathname}`);
  }
  const contentType = response.headers.get("content-type") || "";
  const isScript = scripts.includes(assetPath);
  if (isScript && !/(javascript|ecmascript)/i.test(contentType)) {
    throw new Error(`PAGES_SCRIPT_CONTENT_TYPE_INVALID: ${assetUrl.pathname}: ${contentType}`);
  }
  if (!isScript && !/text\/css/i.test(contentType)) {
    throw new Error(`PAGES_STYLESHEET_CONTENT_TYPE_INVALID: ${assetUrl.pathname}: ${contentType}`);
  }
}

console.log(JSON.stringify({
  status: "PASS",
  pageUrl: page.toString(),
  scripts,
  stylesheets,
  verifiedAssets: scripts.length + stylesheets.length,
}, null, 2));
