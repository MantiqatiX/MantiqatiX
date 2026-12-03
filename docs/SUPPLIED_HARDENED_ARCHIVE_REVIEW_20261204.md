# Supplied P0/P1 hardened-source archive review — 2026-12-04

**Archive:** `MantiqatiX-P0-P1-Hardened-Source-2026-12-03.zip`  
**Nested source root:** `mx_audit/`  
**Related archive:** `bizcatalog-manager (11).zip`  
**Authority:** review-only candidate. The current GitHub `main` branch and live Production Supabase schema remain authoritative.

## Decision

**Do not import the archive wholesale and do not apply its `20261203_security_hardening.sql` migration to Production.** The archive has useful defense-in-depth changes for its legacy Express/local-JSON runtime, but its SQL targets an older database shape and is incompatible with the live Production schema.

## Evidence from live Production (read-only check)

Project `MANTIQATIX FINAL` / `moyhiluyhjsujhwlyeuu`:

| Table named by archive migration | Live Production |
|---|---|
| `businesses` | Present, but columns are `id, tenant_id, organization_id, name, code, status, settings, created_at, updated_at` |
| `products` | Missing |
| `wallets` | Missing |
| `wallet_transactions` | Present, but columns follow the current tenant ledger schema |
| `live_orders` | Missing |
| `security_audit_logs` | Missing |
| `financial_audit_logs` | Missing |

The first statements in the archive migration attempt to enable RLS on `businesses`, then on `products`. Production will fail on the missing `public.products` relation. Even beyond that first blocker, policies reference legacy `businesses` fields such as `is_verified`, `is_frozen`, and `owner_subscriber_id`, which are not columns in the live `businesses` table.

The archive also targets an older naming model (`products`, `wallets`, `live_orders`) while the active schema uses the newer catalog and order model (`catalog_items`, `catalog_item_prices`, `wallet_accounts`, `orders`, etc.). These are not safe search-and-replace equivalents; their constraints, tenant/business/branch scopes, RPC contracts and policies differ.

## Security-design concerns in the archive SQL

1. Platform access is inferred from `auth.jwt()->'app_metadata'->>'role'` values (`admin` / `super_admin`). The live platform-root contract is the server-controlled `private.platform_admins` registry and `mnty_can_platform_admin()`; keep this single authority rather than introducing a second role source.
2. Business-owner scope is based on the old `owner_subscriber_id` model and lacks current tenant/business/branch membership checks.
3. The archive revokes direct browser writes on legacy financial/order tables. The principle is sound, but the target relations are absent and current payments/orders use different server-authoritative RPC/Edge Function paths. Do not port these GRANT changes without a full current-function and client-contract review.
4. It declares public read policies against old verification/frozen flags. Production's publication rules use current business status/settings and active/published catalogue records; the old predicates are not semantically equivalent.

## Useful source-level changes to evaluate separately

The archive's accompanying `P0_P1_EXECUTION_REPORT.md` describes fail-closed production startup, removal of fixed secrets and token-minting fallbacks, HttpOnly session cookies, rate limiting, disabling unsafe legacy account recovery/registration and removal of browser service-role lookup. Those ideas should be compared file-by-file with current `main` before selective porting.

The same report explicitly says:
- full TypeScript typecheck was blocked because `vite/client` was unavailable;
- dependency install timed out;
- unit/integration tests could not run because `tsx` was unavailable;
- SQL/RLS probes were not run;
- build/browser E2E were blocked because Vite was unavailable;
- no production migration/deployment occurred.

Thus the 94-file syntax-transpilation and 21 static assertions reported by that archive are useful preliminary checks, not CI, integration verification or production evidence.

## Integration rule

- Keep the archive immutable as a reference artifact.
- Do not copy its migration into `supabase/migrations/`.
- Do not overwrite current `main` with `mx_audit/`.
- For each potentially useful source hardening change, compare against current GitHub `main`, confirm whether that control already exists, write a targeted regression test, run CI, and only then integrate.
- Any SQL equivalent must be derived from current Production schema and grants, tested on isolated staging, then emitted as a CLI-generated migration after the 328-entry remote migration history is reconciled.

## Current release posture

The archive's own release note says **NOT APPROVED FOR PRODUCTION**. This review confirms that decision for the bundled migration. No Production SQL, RLS policy, grant, Auth setting, Edge Function, financial record, or application data was modified.

## Historical R7 release reports in the BizCatalog archive

The sibling `bizcatalog-manager (11).zip` contains `MANTIQATIX_MASTER_FINAL_REPORT.md`, `RELEASE_REPORT.md`, `TEST_REPORT.md`, `MASTER_TODO.md` and `PROJECT_CONTINUATION.md`. They describe a November 10, 2026 local R7 release, including 99/99 tests, 23/23 production gates, a local Express server, a 24-table JSON database and a legacy 11-table Supabase migration. These statements are historical claims about that archived snapshot, not evidence for the December 2026 GitHub Pages + 138-table Supabase Production environment.

The archive's own `MIGRATION_PLAN.md` explicitly assumes `.data/production-live-db.json` is authoritative and recommends a two-way JSON/Supabase synchronization route. The current production runbook forbids that architecture as a production source of truth. Treat the November reports as historical design/UX references only; their PASS labels, release bundle path and test counts must not be carried forward as current release acceptance.

The archive's `.aistudio/artifacts/brain/e1f944a4-772e-480a-b554-0777f7e9bc47/` directory preserves R7 visual snapshots and media, including files labelled R6/R7. They are valuable original design evidence and have been preserved in the upload; the current GitHub AI Studio workspace is the active code authority. Do not replace the active workspace with the older standalone AI Studio app or delete these visual originals.
