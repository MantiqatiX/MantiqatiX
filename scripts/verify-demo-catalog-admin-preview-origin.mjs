import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/catalog-admin/index.ts", import.meta.url), "utf8");
const helper = await readFile(new URL("../supabase/functions/catalog-admin/_shared/mantiqatix-vercel-preview-origin.mjs", import.meta.url), "utf8");

assert.match(source, /isAllowedMantiqatiXDemoVercelOrigin/);
assert.match(source, /origin === CANONICAL_PUBLIC_ORIGIN \|\| allowedOrigins\.has\(origin\) \|\| isAllowedMantiqatiXDemoVercelOrigin\(origin\)/);
assert.match(source, /if \(origin && !isAllowedOrigin\(origin\)\) return out\(origin, \{ error: "ORIGIN_NOT_ALLOWED" \}, 403\)/);
assert.match(helper, /mnti-demo-\[a-z0-9-\].*islamnagy2022-6503/);
assert.doesNotMatch(helper, /\.vercel\.app\.evil/);

console.log("DEMO_CATALOG_ADMIN_PREVIEW_ORIGIN_CONTRACT=PASS");
