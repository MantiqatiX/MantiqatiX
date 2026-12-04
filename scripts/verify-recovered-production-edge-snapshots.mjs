import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../supabase/recovered-production-functions/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("manifest.json", root), "utf8"));

assert.equal(manifest.project_ref, "moyhiluyhjsujhwlyeuu");
assert.equal(manifest.deployment_performed, false);
assert.equal(manifest.production_mutations, false);
assert.equal(manifest.snapshots.length, 42);

let fileCount = 0;
const slugs = new Set();
for (const snapshot of manifest.snapshots) {
  assert.match(snapshot.slug, /^[a-z0-9-]+$/);
  assert.ok(!slugs.has(snapshot.slug), "duplicate function slug: " + snapshot.slug);
  slugs.add(snapshot.slug);
  assert.ok(Number.isInteger(snapshot.version) && snapshot.version > 0);
  assert.match(snapshot.deployed_bundle_sha256, /^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(snapshot.files) && snapshot.files.length > 0);
  for (const file of snapshot.files) {
    assert.ok(!file.startsWith("/") && !file.includes(".."), "unsafe snapshot path");
    const content = await readFile(new URL(snapshot.slug + "/" + file, root));
    assert.ok(content.length > 0, "empty snapshot file: " + snapshot.slug + "/" + file);
    const source = content.toString("utf8");
    const secretPatterns = [
      /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
      /sb_secret_[A-Za-z0-9_-]{20,}/,
      /sk_live_[A-Za-z0-9]{16,}/,
      /whsec_[A-Za-z0-9_-]{16,}/,
      /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
      /SUPABASE_SERVICE_ROLE_KEY\s*[:=]\s*["'][^"']{24,}["']/
    ];
    for (const pattern of secretPatterns) {
      assert.doesNotMatch(source, pattern, "possible embedded secret in " + snapshot.slug + "/" + file);
    }
    fileCount += 1;
    if (file === "deno.json") JSON.parse(source);
  }
}
assert.equal(fileCount, 61);
console.log("RECOVERED_PRODUCTION_EDGE_SNAPSHOTS=42_FUNCTIONS_61_FILES_PASS");
