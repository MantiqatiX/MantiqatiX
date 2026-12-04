# R7 Archive Reconciliation — 2026-12-04

## Decision

The uploaded `bizcatalog-manager (11).zip` is a historical R7 source archive, not a safe replacement for the current application on `main`. Preserve it as an immutable reference. Do not bulk-copy it into the active application or deploy it.

The archive contains 233 files (approximately 46.1 MB uncompressed). Its `RELEASE_MANIFEST_R7.json` claims `R7-v7.0.0` and describes a "Dual-Engine (Local Authoritative JSON + Supabase PostgreSQL)" architecture. That architecture conflicts with the current project rule that Supabase is authoritative for identity, authorization, and production data.

## Verified source comparison

Git blob SHA comparison between the extracted archive and current `main`:

| Path | Archive Git blob SHA | Current main blob SHA | Result |
|---|---|---|---|
| `server.ts` | `666592bc870df85d1e9292a603b6f004bd872b3b` | `b0bcce3599d6f2733fe111b1abd7facf00a7612a` | Different |
| `src/context/AppContext.tsx` | `a6c304740bff6c945dcde71deb271280b58def72` | `aa9d007600d46f1d44242c5cc579da43aab9518a` | Different |
| `src/lib/supabaseClient.ts` | `eb9b87105e021dfab6cfeeaf89157d9e6b82459e` | `e0e2f5f4db1b2408c9f9f8635bef99ebcb650848` | Different |
| `package.json` | `470d4873c9e2f7a617dc065b712a7f6ef4e983cc` | `c977da12ce7f7a5098fdd4f7888c90e7b68d7716` | Different |
| `supabase/migrations/20261110_mantiqatix_master_production_schema.sql` | `3d060f8702126cf4fa58d0932cfc17c6069630cb` | `3d060f8702126cf4fa58d0932cfc17c6069630cb` | Exact match |

This establishes that the archive contains useful historical material, but its primary runtime files are not the current mainline sources. The one listed migration is byte-identical to the existing mainline migration and must not be duplicated.

## Blocking findings in the archive

1. `server.ts` defines fixed fallback values for `PAYMOB_HMAC_SECRET`, `SESSION_JWT_SECRET`, and `BACKUP_ENCRYPTION_SALT`. The archive does not include the current mainline production-startup guard that rejects missing/weak production secrets.
2. `src/lib/supabaseClient.ts` includes `SUPABASE_SERVICE_ROLE_KEY` in a browser-importable client key-selection expression. A service-role key must never be selectable by a shared/browser module.
3. `AppContext.tsx` persists operational state in `localStorage`, including auth-session, wallets, wallet transactions, sales, orders, and business data. Browser storage is not an authoritative database or authorization boundary.
4. The archive's security report describes broad policies such as public product reads and uses `auth.jwt() ->> 'role' = 'super_admin'` as an administrative bypass. These claims are not evidence of the current Production policy state and do not meet the current private-registry platform-root contract.
5. `RELEASE_MANIFEST_R7.json` contains project reference `moyhiluyhjsujhwlyweuu`, while current main identifies the official Production project as `moyhiluyhjsujhwlyeuu`. The manifest reference is inconsistent and must not be used for deployment or environment configuration.
6. The archive's implementation-status and security reports label broad phases "COMPLETED"/"VERIFIED" without current exact-head CI, deployed runtime evidence, or a Production-equivalent role matrix. These labels are historical assertions, not release evidence.

## Safe reuse policy

- Keep the archive unchanged as a historical source artifact.
- Reuse UI, assets, domain logic, and Android wrapper only after file-level comparison against current main and focused tests.
- Do not copy the archive's `server.ts`, Supabase client, auth/session logic, local JSON persistence, SQL policy claims, or release manifest into the active runtime.
- The existing migration with the matching Git blob SHA is already present; do not add a duplicate migration.
- Supabase Production changes remain blocked behind reconciled migration provenance, isolated PostgreSQL replay, role/tenant/branch tests, rollback evidence, and explicit release approval.

## Verification provenance

- Archive extracted from the user-provided `bizcatalog-manager (11).zip` in this execution.
- Current-main file blob SHAs were read from `MantiqatiX/mantiqatiX` at `fe185d588ba9c74c86e195be0b663d94da2711e8`.
- Archive Git blob SHAs were calculated from the extracted file bytes using Git's `blob <length>\0<content>` SHA-1 format.
- This document records source comparison only; it does not claim an integration, deployment, or Production database change.
