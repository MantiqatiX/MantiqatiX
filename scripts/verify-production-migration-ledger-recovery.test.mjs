import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../supabase/migrations/production-ledger-recovery-manifest.json", import.meta.url), "utf8"));
const migrationDirectory = new URL("../supabase/migrations/", import.meta.url);
const legacyArchive = new URL("../supabase/archive/legacy/20261110_mantiqatix_master_production_schema.sql", import.meta.url);
const legacyMigrationPath = new URL("../supabase/migrations/20261110_mantiqatix_master_production_schema.sql", import.meta.url);

test("Production migration recovery manifest covers all unique applied versions", () => {
  assert.equal(manifest.format, "mantiqatix-production-migration-ledger-recovery-v1");
  assert.equal(manifest.record_count, 328);
  assert.equal(manifest.entries.length, 328);
  const versions = manifest.entries.map((entry) => entry.version);
  assert.equal(new Set(versions).size, 328);
  for (const entry of manifest.entries) {
    assert.match(entry.version, /^\d{14}$/);
    assert.match(entry.name, /^[a-z0-9_]+$/);
    assert.ok(entry.statement_count >= 1);
    assert.ok(entry.byte_length > 0);
    assert.match(entry.sha256, /^[a-f0-9]{64}$/);
  }
});

test("every recovered migration matches the Production ledger statement payload digest", async () => {
  for (const entry of manifest.entries) {
    const filename = `${entry.version}_${entry.name}.sql`;
    const sql = await readFile(new URL(filename, migrationDirectory), "utf8");
    assert.equal(Buffer.byteLength(sql, "utf8"), entry.byte_length, filename + " byte length mismatch");
    const digest = createHash("sha256").update(sql, "utf8").digest("hex");
    assert.equal(digest, entry.sha256, filename + " SHA-256 mismatch");
  }
  const migrationFiles = (await readdir(migrationDirectory)).filter((name) => /^\d{14}_[a-z0-9_]+\.sql$/.test(name));
  assert.equal(migrationFiles.length, 328);
});

test("non-ledger legacy schema is preserved outside the active migration chain", async () => {
  const archived = await readFile(legacyArchive, "utf8");
  assert.ok(archived.length > 9000);
  await assert.rejects(readFile(legacyMigrationPath, "utf8"), { code: "ENOENT" });
});

console.log("PRODUCTION_MIGRATION_LEDGER_RECOVERY=PASS");
