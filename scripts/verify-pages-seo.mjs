import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const siteUrl = 'https://mantiqatix.github.io/mantiqatiX/';
const imagePath = 'assets/aistudio/9db84106-5e82-4728-8045-566110fcff3a_506a1bed.png';
const imageUrl = new URL(imagePath, siteUrl).toString();
const description =
  'MantiqatiX دليل للأنشطة والخدمات والكتالوجات العامة في مصر. تظهر البيانات بعد التحقق من مصدرها والتأكد من السماح بنشرها.';

const indexPath = path.join(distDir, 'index.html');
assert.ok(fs.existsSync(indexPath), 'P15_SEO_INDEX_MISSING: build dist/index.html before verifying SEO.');
const html = fs.readFileSync(indexPath, 'utf8');

const exactlyOne = (pattern, label) => {
  const matches = html.match(pattern) ?? [];
  assert.equal(matches.length, 1, `P15_SEO_TAG_COUNT_INVALID: expected exactly one ${label}, found ${matches.length}.`);
};

assert.match(html, /<html[^>]*lang="ar"[^>]*dir="rtl"/, 'P15_SEO_LANGUAGE_INVALID: Arabic RTL document metadata is required.');
assert.match(html, /<title>MantiqatiX - الدليل العام للأنشطة والخدمات<\/title>/, 'P15_SEO_TITLE_MISSING: public title is missing.');
assert.ok(html.includes(`<meta name="description" content="${description}"`), 'P15_SEO_DESCRIPTION_MISSING: public description is missing.');
exactlyOne(/<link rel="canonical" href="https:\/\/mantiqatix\.github\.io\/mantiqatiX\/"\s*\/>/g, 'canonical link');
exactlyOne(/<meta property="og:url" content="https:\/\/mantiqatix\.github\.io\/mantiqatiX\/"\s*\/>/g, 'Open Graph URL');
exactlyOne(/<meta property="og:image" content="https:\/\/mantiqatix\.github\.io\/mantiqatiX\/assets\/aistudio\/9db84106-5e82-4728-8045-566110fcff3a_506a1bed\.png"\s*\/>/g, 'absolute Open Graph image');
exactlyOne(/<meta name="twitter:image" content="https:\/\/mantiqatix\.github\.io\/mantiqatiX\/assets\/aistudio\/9db84106-5e82-4728-8045-566110fcff3a_506a1bed\.png"\s*\/>/g, 'Twitter image');
for (const [label, token] of [
  ['robots', 'index,follow,max-image-preview:large'],
  ['og title', 'og:title'],
  ['og description', 'og:description'],
  ['og type', 'content="website"'],
  ['og site name', 'og:site_name'],
  ['og locale', 'ar_EG'],
  ['og secure image', 'og:image:secure_url'],
  ['og image type', 'image/png'],
  ['og image alt', 'og:image:alt'],
  ['twitter title', 'twitter:title'],
  ['twitter description', 'twitter:description'],
  ['twitter image alt', 'twitter:image:alt'],
  ['structured website data', '"@type":"WebSite"'],
]) {
  assert.ok(html.includes(token), `P15_SEO_METADATA_MISSING: ${label} metadata is required.`);
}
assert.ok(!html.includes('%BASE_URL%') && !html.includes('__MANTIQATIX_'), 'P15_SEO_PLACEHOLDER_LEFT: unresolved build placeholders remain.');
assert.ok(!html.includes('/src/main.tsx'), 'P15_SEO_WRONG_ENTRY: the demo application entry must not ship to the public directory.');

const imageFile = path.join(distDir, imagePath);
assert.ok(fs.existsSync(imageFile), `P15_SEO_OG_IMAGE_MISSING: expected image asset at ${imageFile}.`);
const actualImageUrl = new URL(imageUrl);
assert.equal(actualImageUrl.protocol, 'https:', 'P15_SEO_OG_IMAGE_HTTPS_REQUIRED: social image must use HTTPS.');

const sitemapPath = path.join(distDir, 'sitemap.xml');
assert.ok(fs.existsSync(sitemapPath), 'P15_SEO_SITEMAP_MISSING: dist/sitemap.xml is required.');
const sitemap = fs.readFileSync(sitemapPath, 'utf8');
assert.match(sitemap, /<urlset\s+xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/, 'P15_SEO_SITEMAP_INVALID: sitemap namespace is invalid.');
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
assert.deepEqual(locations, [siteUrl], 'P15_SEO_SITEMAP_SCOPE_INVALID: only the published public landing URL may be listed until route-specific pages are indexable.');
assert.ok(!sitemap.includes('<lastmod>'), 'P15_SEO_SITEMAP_LASTMOD_UNVERIFIED: do not publish an unverified lastmod date.');

const projectMetadataPath = path.resolve('metadata.json');
assert.ok(fs.existsSync(projectMetadataPath), 'P15_SEO_METADATA_JSON_MISSING: root metadata.json is required.');
const projectMetadata = JSON.parse(fs.readFileSync(projectMetadataPath, 'utf8'));
assert.equal(projectMetadata.name, 'MantiqatiX - الدليل العام للأنشطة والخدمات', 'P15_SEO_METADATA_NAME_MISMATCH: metadata.json project name must match the public title.');
assert.deepEqual(projectMetadata.seo, {
  title: 'MantiqatiX - الدليل العام للأنشطة والخدمات',
  description,
  canonicalUrl: siteUrl,
  language: 'ar',
  locale: 'ar_EG',
  direction: 'rtl',
}, 'P15_SEO_METADATA_JSON_MISMATCH: metadata.json SEO fields must match the published HTML canonical metadata.');

console.log('P15_SEO=PASS; canonical, Arabic metadata, Open Graph, Twitter cards, structured WebSite data, image asset, and single-route sitemap verified.');
