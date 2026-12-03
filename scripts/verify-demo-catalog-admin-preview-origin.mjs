import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../supabase/functions/catalog-admin/index.ts", import.meta.url), "utf8");
const helper = await readFile(new URL("../supabase/functions/catalog-admin/_shared/mantiqatix-vercel-preview-origin.mjs", import.meta.url), "utf8");

assert.ok(source.includes("isAllowedMantiqatiXDemoVercelOrigin"));
assert.ok(source.includes("origin !== null && (allowedOrigins.has(origin) || isAllowedMantiqatiXDemoVercelOrigin(origin))"));
assert.ok(source.includes('if (origin && !isAllowedOrigin(origin)) return out(origin, { error: "ORIGIN_NOT_ALLOWED" }, 403)'));
assert.ok(helper.includes("mnti-demo-[a-z0-9-]+-islamnagy2022-6503"));
assert.ok(!helper.includes(".vercel.app.evil"));

console.log("DEMO_CATALOG_ADMIN_PREVIEW_ORIGIN_CONTRACT=PASS");
