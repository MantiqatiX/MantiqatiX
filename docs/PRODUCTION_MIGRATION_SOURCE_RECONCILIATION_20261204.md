# Production migration source reconciliation — 2026-12-04

## Status

**Source recovery complete for all 328 migration-ledger records. Runtime schema parity is not yet certified.** This is a source-only recovery; no database mutation was performed.

## Production ledger evidence

Read-only inspection of `supabase_migrations.schema_migrations` on Production returned:

- 328 applied migration records.
- Version range: `20260808000000` through `20261203195847`.
- All 328 versions are unique, exactly 14 digits, and have a non-empty migration name.
- All 328 records contain SQL in the `statements` array.
- 317 records predate December 2026; 11 records are from December 2026.
- Total recorded SQL payload: 1,117,934 characters.
- Four duplicate migration names exist, but version IDs are unique; filenames therefore use both version and name.

## Recovery performed in this branch

All 328 migration files were reconstructed from the exact Production ledger records. For each record:

- Filename: `<version>_<name>.sql`, using the exact remote version/name pair.
- File content: the ordered `statements[]` payload joined with two LF characters.
- Each statement string is preserved verbatim and in ledger order. Historical comments are retained exactly as recorded, even when a comment refers to an earlier local filename; no historical SQL payload is rewritten to cosmetically repair comments.
- `supabase/migrations/production-ledger-recovery-manifest.json` records the 328 version/name pairs, statement counts, reconstructed file lengths, and SHA-256 digests.

This recovers the eight missing order-permission migrations as well as the 317 earlier records. It also normalizes the three already tracked 14-digit recent migrations to the recorded ledger statement payloads.

### Legacy schema snapshot

The former `supabase/migrations/20261110_mantiqatix_master_production_schema.sql` file was not present in the Production migration ledger. Its 8-digit prefix is not a 14-digit applied migration version, and its schema describes a legacy model that does not match the current Production schema. It has been moved byte-for-byte to:

`supabase/archive/legacy/20261110_mantiqatix_master_production_schema.sql`

The original source is preserved. It is intentionally excluded from the active migration directory so it cannot be mistaken for a pending Production migration.

### Historical comment discrepancy preserved verbatim

The recovered ledger payload for `20261203195847_platform_admin_helper_registry_only.sql` contains a comment referencing `20261203153000_platform_admin_registry_boolean_guard.sql`. That version is not present in the 328-row applied ledger; the immediately preceding registry-guard ledger entry is `20261203195838_platform_admin_registry_boolean_guard`. The comment is not executable SQL. The recovered file deliberately preserves the live ledger payload byte-for-byte rather than silently rewriting historical SQL. Treat the comment as stale provenance text, not as a real migration dependency.

## Verification

A new CI test, `scripts/verify-production-migration-ledger-recovery.test.mjs`, verifies:

1. The manifest contains exactly 328 unique applied version IDs.
2. Every migration file exists under the exact version/name filename.
3. Every file's UTF-8 length and SHA-256 match the manifest, which is derived from the Production ledger's ordered statements.
4. The legacy schema snapshot remains preserved under `supabase/archive/legacy` and is absent from `supabase/migrations`.

## Safety boundary

- No Production or DEMO SQL was executed or applied.
- No migration history row was inserted, deleted, or updated.
- No `supabase db push`, `db reset`, `apply_migration`, GRANT/RLS/Auth change, or Edge Function deployment was performed.
- The recovered files are historical source artifacts for already-applied Production migrations. They must not be treated as new schema changes.

## Remaining release gates

File-level source recovery is now complete, but clean-install compatibility is not yet proven. Before any future migration deployment:

1. Run the complete migration chain against a disposable Supabase/PostgreSQL environment with the required extensions and platform schemas.
2. Resolve any environment-dependent statements without changing the historical source payloads; record prerequisites separately.
3. Compare reconstructed schema, functions, policies, grants, triggers, extensions, and storage configuration with Production.
4. Rehearse restore and rollback from an isolated backup.
5. Re-run the live migration manifest and Edge Function inventory after merge.

**Release decision:** migration source coverage = 328/328 ledger records. Runtime reconstruction/parity = NOT YET VERIFIED. Production database remains unchanged.
