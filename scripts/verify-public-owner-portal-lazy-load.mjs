import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const landing = await readFile(new URL("../src/components/public/PublicDirectoryLanding.tsx", import.meta.url), "utf8");

assert.doesNotMatch(
  landing,
  /import\s*\{\s*PublicOwnerPortal\s*\}\s*from\s*['"]\.\/PublicOwnerPortal['"]/,
  "the public landing page must not statically import the owner portal",
);
assert.match(
  landing,
  /React\.lazy\(\(\)\s*=>\s*import\(['"]\.\/PublicOwnerPortal['"]\)/,
  "the owner portal must be a separate lazy-loaded chunk",
);
assert.match(
  landing,
  /const \[hasLoadedOwnerPortal, setHasLoadedOwnerPortal\] = useState\(false\)/,
  "the owner portal must not mount before the first explicit user action",
);
assert.match(
  landing,
  /setHasLoadedOwnerPortal\(true\);\s*setIsOwnerPortalOpen\(true\)/,
  "the owner button must trigger the first load",
);
assert.match(landing, /<React\.Suspense/, "the async owner chunk must have a loading boundary");
assert.match(
  landing,
  /\{hasLoadedOwnerPortal \? \([\s\S]*?<LazyPublicOwnerPortal isOpen=\{isOwnerPortalOpen\}/,
  "after first load, the portal must remain mounted while closed so its auth session is preserved",
);

console.log("PUBLIC_OWNER_PORTAL_LAZY_LOAD=PASS; deferred first load; Suspense fallback; mounted after first use to preserve owner session");
