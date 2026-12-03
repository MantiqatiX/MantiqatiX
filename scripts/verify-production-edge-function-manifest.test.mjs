import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const manifest = JSON.parse(await readFile(new URL("../supabase/production-edge-function-manifest.json", import.meta.url), "utf8"));
const config = await readFile(new URL("../supabase/config.toml", import.meta.url), "utf8");
const read = (path) => readFile(resolve(root, path, "index.ts"), "utf8");

test("manifest records the complete active Production Edge Function inventory", () => {
  assert.equal(manifest.schema_version, 1);
  assert.equal(manifest.project_ref, "moyhiluyhjsujhwlyeuu");
  assert.equal(manifest.functions.length, 45);
  assert.match(config, /^project_id = "mantiqatix-local"$/m);
  assert.doesNotMatch(config, new RegExp(manifest.project_ref));
  assert.equal(new Set(manifest.functions.map((f) => f.slug)).size, manifest.functions.length);
  for (const fn of manifest.functions) {
    assert.ok(fn.slug && Number.isInteger(fn.production_version));
    assert.equal(typeof fn.verify_jwt, "boolean");
    assert.equal(fn.status, "ACTIVE");
    const block = config.split(/(?=^\\[functions\\.)/m).find((part) => part.startsWith(`[functions.${fn.slug}]`));
    assert.ok(block, `${fn.slug} is missing from supabase/config.toml`);
    assert.match(block, new RegExp(`^verify_jwt\\s*=\\s*${fn.verify_jwt}import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const manifest = JSON.parse(await readFile(new URL("../supabase/production-edge-function-manifest.json", import.meta.url), "utf8"));
const config = await readFile(new URL("../supabase/config.toml", import.meta.url), "utf8");
const read = (path) => readFile(resolve(root, path, "index.ts"), "utf8");

test("manifest records the complete active Production Edge Function inventory", () => {
  assert.equal(manifest.schema_version, 1);
  assert.equal(manifest.project_ref, "moyhiluyhjsujhwlyeuu");
  assert.equal(manifest.functions.length, 45);
  assert.equal(new Set(manifest.functions.map((f) => f.slug)).size, manifest.functions.length);
  for (const fn of manifest.functions) {
    assert.ok(fn.slug && Number.isInteger(fn.production_version));
    assert.equal(typeof fn.verify_jwt, "boolean");
, "m"), `${fn.slug} verify_jwt does not match Production`);
  }
});

test("every Production function has a tracked source or an immutable Production snapshot", async () => {
  for (const fn of manifest.functions) {
    if (fn.source_path) {
      const source = await read(fn.source_path);
      assert.ok(source.length > 100, `${fn.slug} source is unexpectedly empty`);
    }
    if (fn.production_snapshot_path) {
      const snapshot = await read(fn.production_snapshot_path);
      assert.ok(snapshot.length > 100, `${fn.slug} Production snapshot is unexpectedly empty`);
    }
    assert.ok(fn.source_path || fn.production_snapshot_path, `${fn.slug} has no source path`);
  }
});

test("known source drift is explicitly represented and cannot be mistaken for deployed parity", () => {
  const bySlug = Object.fromEntries(manifest.functions.map((f) => [f.slug, f]));
  assert.equal(bySlug["ai-studio-assist"].source_status, "candidate-differs-from-production");
  assert.equal(bySlug["catalog-admin"].source_status, "candidate-differs-from-production");
  assert.equal(bySlug["paymob-webhook"].source_status, "snapshot-only-production-v11");
  assert.equal(bySlug["paymob-webhook"].source_path, null);
});

test("tracked entrypoints and snapshots do not contain common hardcoded credential formats", async () => {
  const patterns = [
    /sb_secret_[A-Za-z0-9_-]{20,}/,
    /sk_(?:live|test)_[A-Za-z0-9]{16,}/,
    /AKIA[0-9A-Z]{16}/,
    /gh[pousr]_[A-Za-z0-9]{20,}/,
    /github_pat_[A-Za-z0-9_]{20,}/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/
  ];
  for (const fn of manifest.functions) {
    for (const base of [fn.source_path, fn.production_snapshot_path].filter(Boolean)) {
      const source = await read(base);
      for (const pattern of patterns) assert.doesNotMatch(source, pattern, `${fn.slug} contains a possible hardcoded secret`);
    }
  }
});
