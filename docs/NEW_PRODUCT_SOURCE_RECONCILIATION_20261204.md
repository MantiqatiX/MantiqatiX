# New Product / AI Studio R7 Source Reconciliation — 2026-12-04

## Source identity

- Uploaded source archive: `bizcatalog-manager (11).zip`.
- AI Studio app ID in the archive metadata/README: `e1f944a4-772e-480a-b554-0777f7e9bc47`.
- Archive snapshot date: 2026-11-11 (ZIP entry timestamps); R7 release manifest says `R7-v7.0.0`, built 2026-11-10.
- Archive contains 233 files, approximately 46.06 MB uncompressed.
- Supplied operational authority: `الامر-التقني.txt` (MASTER SOURCE OF TRUTH — MantiqatiX).
- Current repository and Production database remain the implementation authority. The archive is a historical product/source input, not a deployable replacement or an independent Production truth.

## Exact source reconciliation against current `main`

The following files are byte-identical by Git blob SHA and should be reused rather than copied again:

| Archive path | Git blob SHA (archive and current main) |
|---|---|
| `src/components/common/ProductionPhasesControlPanel.tsx` | `e803ca07e010fe88f1dee2d7e3b079741a25cad1` |
| `src/data/sectorBlueprints.ts` | `ad7a76fe613b5ce57459d20a32724288a6454124` |
| `src/utils/geoCoordinates.ts` | `3902d82752147fc5b7f0b94a9455ff4005f7616a` |
| `src/data/allBusinessesProductsCatalog.ts` | `cafcd7b406a01d5cc25d1dd4278e7440f02bf35d` |

The following important paths exist in both sources but are different revisions. Keep current `main` unless a deliberate, tested feature-level port is approved; do not overwrite newer code with the archive:

| Path | Archive Git blob SHA | Current main Git blob SHA |
|---|---|---|
| `src/App.tsx` | `436735f369a2cfec1050d613e3ba9899ac104355` | `48ce6056ac00cc515c49e58aad1499dc9367ab82` |
| `server.ts` | `666592bc870df85d1e9292a603b6f004bd872b3b` | `b0bcce3599d6f2733fe111b1abd7facf00a7612a` |
| `src/lib/supabaseClient.ts` | `eb9b87105e021dfab6cfeeaf89157d9e6b82459e` | `e0e2f5f4db1b2408c9f9f8635bef99ebcb650848` |
| `src/components/auth/LoginModal.tsx` | `5256291f323e6e76b1c08b826c0cfe2c9c88e43f` | `c64544209ab785ebbb87437154f5b8de39bd72fb` |
| `src/components/admin/UnifiedEnterpriseDashboard.tsx` | `a01414af5b2fa6981e27af731a00180a352ba5ba` | `37912035e0584c86836916df0ea47b4ab6e07ba2` |
| `src/components/merchant/MerchantDashboard.tsx` | `69f19aa7490d44f121005b5af765faaad7680544` | `275eb99bfc66fe8dda4029aed2c8c4db201308ea` |
| `src/components/MantyGoBiddingView.tsx` | `402f0ee5c7bb190aa6aab4f29cc255039f005437` | `5a3178f5c32fc9dd94e5acb7df6440207117389c` |
| `src/components/ContactUsView.tsx` | `76ef151e8cdca50887589931b10cc2b0423c407a` | `15d43f86832ba7af38c6cec7cbb0243c9ad688aa` |

## Archive-only or archive-era claims that are not accepted as current Production evidence

- `TODO.md` claims 23/23 gates and 100% readiness; `MASTER_TODO.md` marks many modules VERIFIED. These are historical self-reported status statements, not current-main CI, live database, or production deployment evidence.
- `RELEASE_MANIFEST_R7.json` records 26 verified businesses. The 2026-12-04 live Production audit instead observed 10 published businesses in the public directory. The counts refer to different snapshots/scopes and must not be conflated.
- The archive describes a dual-authority design with local JSON persistence at `.data/production-live-db.json` plus Supabase sync/pull. Current main deliberately disables legacy full-state and Supabase sync/pull routes to avoid overwriting or disclosing canonical data.
- The archive's `supabase/migrations/20261110_mantiqatix_master_production_schema.sql` declares 7 tables and 7 policies, not the 11-table mapping claimed in the archive documentation. It is not the 328-entry live Production migration history and must not be replayed or applied to Production.
- In that archive migration, `businesses.is_verified` defaults to TRUE, product public SELECT uses `USING (TRUE)`, and owner/admin policies use direct JWT role/subject claims. These are not accepted as the current verified membership/consent/tenant authorization contract; any reuse requires a fresh RLS and API contract review.
- The archive's browser-importable `src/lib/supabaseClient.ts` can fall back to `process.env.SUPABASE_SERVICE_ROLE_KEY`. Current main's browser client explicitly uses only a publishable/anon key. Never restore the archive fallback.
- The archive contains a hard-coded session-signing fallback in `src/utils/productionEnterpriseEngine.ts` and development/default secret fallbacks in `server.ts`. Current main has a production startup guard; PR #164 additionally removes the helper-level default so token and audit signing require an explicit secret.
- The archive seeds an admin password fallback of `admin`; current main has removed that seed default and its login UI uses Supabase Auth. Do not copy the archive login flow back.
- The archive's R7 test report says 99/99 passed on 2026-11-10. This is not evidence for current main, live Supabase RLS, OAuth, Payments, Android signing, staging restore, or deployment.

## Integration decisions

1. Preserve original archive and AI Studio assets; do not overwrite them.
2. Reuse byte-identical files already on main without copying.
3. For changed files, prefer current main and port only specific missing business behavior with tests.
4. Keep Supabase as the identity, membership, authorization and canonical data authority.
5. Keep localStorage and local JSON as non-authoritative UI/cache or isolated development fixtures only; never as a source of roles, balances, orders or tenant authorization.
6. Do not apply the archive SQL migration or restore its sync/pull behavior.
7. Continue P0/P1 integration by matching each R7 screen/operation to an existing approved Edge Function/RPC, then migrate one operation at a time with positive and negative actor/tenant/branch tests.

## Validation performed for this reconciliation

- Archive extracted and inventoried without changing the uploaded ZIP.
- Git blob SHA comparisons performed for the listed shared files.
- Archive migration table/policy counts inspected directly.
- Current-main source paths and current Production readiness audit checked.
- `npm install --offline` could not proceed because required packages were not present in the local npm cache; a network install timed out. Therefore no archive build or archive test suite is claimed as executed.
- No Production or DEMO database, Auth settings, grants, users, orders, wallets, payments, or deployed application were modified by this reconciliation.


## R7 release-manifest project identity mismatch — 2026-12-04

The uploaded `RELEASE_MANIFEST_R7.json` declares:
- Supabase ref: `moyhiluyhjsujhwlyweuu`
- Supabase URL: `https://moyhiluyhjsujhwlyweuu.supabase.co`
- Architecture: `Dual-Engine (Local Authoritative JSON + Supabase PostgreSQL)`

The connected Production project used for the read-only audit is `moyhiluyhjsujhwlyeuu` (`https://moyhiluyhjsujhwlyeuu.supabase.co`). The archive manifest contains an extra `w` before `euu`; it does not identify the connected Production project and must not be used for CLI, deployment, backup, migration, or API configuration.

The manifest's dual-engine/local-authoritative-JSON statement also conflicts with the supplied 2026-12-04 operational authority: Supabase is the canonical source for identity, memberships, authorization and business data; local JSON is not an authoritative production datastore. Preserve the archive as historical input, but do not restore its local JSON persistence/sync/pull model.

No connection attempt was made against the archive-declared project ref. The project identity discrepancy was established by comparing the uploaded manifest with the already-confirmed Production project ref only.
