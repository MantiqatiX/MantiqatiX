# P13 — Disaster Recovery and Verified Backup/Restore

**Branch:** `fix/p13-recovery-verified-20261204`  
**Base:** `main` at `4b1f1e848e3390e828a2fe3aa4fb8bd1aa2e666a`  
**Status:** Code changes prepared for CI review; production recovery is NOT approved.

## Scope and source-of-truth boundary

The current R7 Express runtime explicitly refuses to start when `NODE_ENV=production` because it still contains the legacy local JSON/seed-data store and has not completed migration to Supabase-authoritative runtime contracts. P13 changes in this branch harden that **local preview/staging compatibility backup path only**. They do not back up, restore, or roll back the authoritative Supabase PostgreSQL production database.

Supabase remains the source of truth for production identity, permissions, and data. Production disaster recovery must use the configured Supabase backup/PITR facilities and a verified recovery runbook. No Supabase project credentials or isolated staging database were supplied to this execution, so no live Supabase backup, PITR, or restore drill is claimed.

## Changes prepared

1. Backup records now carry a full 64-hex-character SHA-256 digest of the serialized snapshot and collision-resistant identifiers.
2. New AES-256-GCM envelopes use a 96-bit nonce, per-backup salt, authenticated tag, strict envelope validation, and reject plaintext JSON masquerading as encrypted data. Existing 128-bit-nonce AES-GCM envelopes remain readable.
3. Encrypted backup artifacts are published atomically with exclusive no-overwrite semantics, private file permissions, fsync, read-after-write decryption, and complete digest verification.
4. Production JSON snapshot writes use a private temporary file and atomic rename rather than direct in-place writes.
5. Backup creation fails closed if the artifact or manifest cannot be committed. No success response is returned for partial writes.
6. Download validates the backup ID, manifest registration, schema, required collections, manifest counts, decryption authentication, and snapshot digest. It never falls back to downloading the current live database.
7. Restore requires an explicit registered backup ID and a verified encrypted artifact. It refuses path traversal, missing artifacts, schema mismatch, tampering, and incomplete snapshots.
8. Local snapshot restore preserves a separately encrypted Safety Snapshot and persists its manifest before attempting to replace the current local snapshot. This is not production rollback. Failed writes return an error and keep the Safety Snapshot.
9. The local JSON restore route remains Super Admin-only. The production rollback endpoint intentionally remains HTTP 410 (`LEGACY_LOCAL_JSON_ROLLBACK_DISABLED`) until a Supabase-authoritative rollback contract is implemented and independently verified.
10. The Section 13 JSON round-trip helper now reports `SIMULATED`, never `VERIFIED`. Production gates 17 (Backup & Restore) and 23 (Rollback) remain `BLOCKED` until a real isolated Supabase recovery and rollback drill is evidenced.

## Tests added to CI

- AES-256-GCM 96-bit nonce round-trip and tamper rejection.
- Reject unauthenticated/plain JSON artifacts and short encryption secrets.
- Full snapshot checksum catches data alteration even when collection counts are unchanged.
- Unique backup IDs and path-traversal identifier rejection.
- Atomic JSON writes and encrypted artifact read-after-write verification.
- Private file permissions, refusal to overwrite an existing backup, and cleanup when checksum verification fails.
- Explicit regression test ensuring JSON round-trip is not represented as a real restore and P13 release gates remain blocked.

Commands:
- `npm run test:production-enterprise`
- `npm run test:master-production-directives`

These commands are wired into `.github/workflows/source-verification.yml`. They must pass on the PR commit before merge.

## Remaining release blockers

| Gate | Evidence still required | Current state |
|---|---|---|
| GitHub CI | Tests, TypeScript validation, source checks, and build on the final PR SHA | Pending CI |
| Supabase backup | Confirm project backup/PITR plan, retention, region, and restore-point availability | Not verified |
| Staging restore | Restore a real isolated Supabase snapshot and verify schema, row counts, critical relations, RLS, and application reads | Not run |
| Rollback drill | Restore a known-good point, validate service health and data integrity, and record elapsed RTO/RPO | Not run |
| Off-site protection | Confirm backup retention independent of the application host and prove access controls | Not verified |
| Production release | R7 runtime migration and production release gates | Blocked by existing startup guard |

## Acceptance rule

P13 code changes may be considered ready for review only after CI succeeds. P13 **must not** be marked production-verified, and no production deployment or Supabase restore should be performed, until the Supabase staging restore and rollback drill have passed and their evidence is recorded.
