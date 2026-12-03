export function extractBuiltAssets(html, basePath = "/mantiqatiX/") {
  if (typeof html !== "string" || !html.trim()) {
    throw new Error("PAGES_HTML_EMPTY");
  }
  if (html.includes("%BASE_URL%")) {
    throw new Error("PAGES_BASE_URL_PLACEHOLDER_UNRESOLVED");
  }
  if (/\bsrc=["']\/src\/(?:main|public-pages)\.tsx["']/.test(html)) {
    throw new Error("PAGES_SERVING_SOURCE_TSX_INSTEAD_OF_BUILD");
  }

  const scriptMatches = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+\.js(?:\?[^"']*)?)["'][^>]*>/gi)];
  const cssMatches = [...html.matchAll(/<link\b[^>]*\bhref=["']([^"']+\.css(?:\?[^"']*)?)["'][^>]*>/gi)];
  const normalize = (value) => new URL(value, `https://pages.invalid${basePath}`).pathname;

  const scripts = scriptMatches.map((match) => normalize(match[1]));
  const stylesheets = cssMatches.map((match) => normalize(match[1]));
  const expectedPrefix = `${basePath.replace(/\/$/, "")}/assets/`;

  if (scripts.length === 0) throw new Error("PAGES_BUILT_SCRIPT_MISSING");
  if (stylesheets.length === 0) throw new Error("PAGES_BUILT_STYLESHEET_MISSING");
  if (scripts.some((asset) => !asset.startsWith(expectedPrefix))) {
    throw new Error("PAGES_SCRIPT_OUTSIDE_PROJECT_ASSETS");
  }
  if (stylesheets.some((asset) => !asset.startsWith(expectedPrefix))) {
    throw new Error("PAGES_STYLESHEET_OUTSIDE_PROJECT_ASSETS");
  }
  return { scripts, stylesheets };
}
