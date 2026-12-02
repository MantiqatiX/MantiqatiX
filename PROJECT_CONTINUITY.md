# MantiqatiX Project Continuity & Source-of-Truth

**Owner directive:** The repository `MantiqatiX/mantiqatiX` is the primary MantiqatiX workspace and the intended Google AI Studio sync destination. The public product brand is **MantiqatiX**.

**Supporting repository:** `MantiqatiX/Manty` is a secondary engineering reference. Reuse its verified fixes, tests, contracts, workflows and architecture where they fit. Do not replace this repository wholesale with Manty, and do not copy Manty's files without a source-to-target contract review.

## Mandatory start-of-session procedure

Before every task, AI coding session, or repository change:

1. Read this file and the complete `TODO.md`.
2. Inspect the current branch, latest commit, open changes and relevant source files.
3. Check `MantiqatiX/Manty` main and its current continuity/TODO records for relevant fixes or contracts.
4. Establish what is actually implemented and tested. Historical reports and TODO checkmarks are not proof of runtime or Production behavior.
5. Record the task, affected areas, dependencies, risks and verification plan before implementation.

## Required execution cycle

`Analyze → Impact → Plan → Implement → Integrate → Test → Security Review → Verify → Release Decision → Monitor → Update TODO and this file`

For each task:
- Use a dedicated working branch. Keep `main` unchanged until the work is reviewed and verified.
- Make the smallest safe change; preserve existing working behavior and Git history.
- Run the relevant tests and build against the exact branch/commit. Record the actual command, result, and evidence.
- Review authentication, authorization, tenant/business/branch scope, RLS, data privacy, idempotency, secrets, and browser/server boundaries where applicable.
- Update `TODO.md` and this file with completed evidence, blockers, and the next exact action.
- Use only these statuses: `PASS`, `IMPLEMENTED`, `WAIT`, `BLOCKED`, `TODO`, `NOT VERIFIED`.
- Never report 100%, Production Ready, or VERIFIED based only on file presence, screenshots, historical reports, or an unexecuted test claim.

## Source authority and integration boundaries

1. This repository is the designated primary development destination for MantiqatiX and Google AI Studio synchronization.
2. Manty is a supporting reference. Its current web/Supabase implementation and verification evidence may be ported selectively.
3. Supabase must be the sole authority for Production identity, authorization and business/customer/financial data. Local files or browser storage may not become a competing Production database.
4. Never expose `SUPABASE_SERVICE_ROLE_KEY`, payment secrets, signing secrets, backup keys, or other privileged credentials to browser-importable modules or generated client assets.
5. Never import seed/demo users, fake business/customer/financial records, insecure fallback authentication, local JSON production-state engines, or unverified payment logic into a Production path.
6. Do not deploy schema migrations or Edge Functions piecemeal when they have shared database/API dependencies. Reconcile the complete ordered release set first.
7. Do not mutate the live Production database, Auth, RLS/grants, Storage, Edge Functions, payments, wallets, settlements, or customer/business records during source-only work.

## Verified starting checkpoint — 2026-12-01

### Primary repository
- Repository: `MantiqatiX/mantiqatiX`
- Default branch: `main`
- Observed main head: `599fce2fcd608169f1575fa69cebb54ad51908c1`
- Safety branch: `backup/pre-manty-reconciliation-20261201`
- Work branch: `integration/manty-reconciliation-20261201`

### Supporting repository
- Repository: `MantiqatiX/Manty`
- Default branch: `main`
- Observed latest commit: `dc9bcf05658692f17a65e614d6cc27c883a1e78a`
- Its README identifies MantiqatiX as the sole public brand and describes the current web/Supabase application as the production source baseline. Its Project Continuity entry dated 2026-11-30 records the full-platform gate as `BLOCKED / NOT CERTIFIED`.

### Initial source findings requiring remediation or proof
These are source-level findings, not proof of a live Production compromise:

- `src/lib/supabaseClient.ts` sets the Supabase project ref to `moyhiluyhjsujhwlyweuu`; Manty's latest recorded Production reference is `moyhiluyhjsujhwlyeuu`. Confirm against the current owner-controlled Production configuration before changing either value.
- The shared Supabase client chooses `SUPABASE_SERVICE_ROLE_KEY` before anon-key variables. This is an unsafe browser/server boundary and must be split into server-only privileged access and browser anon-only access.
- `server.ts` contains fallback values for `PAYMOB_HMAC_SECRET`, `SESSION_JWT_SECRET`, and `BACKUP_ENCRYPTION_SALT`. Production must fail closed when strong secrets are absent; no fallback secret is acceptable.
- `server.ts` and the project context include a local JSON/seed-data architecture. Reconcile each data path with the current Supabase contracts before any Production use.
- Root `package.json` defines `lint` as `tsc --noEmit` and does not define a test script. The current `TODO.md` claims 99/99 passing tests and 23/23 verified gates; those claims are **NOT VERIFIED** until reproducible commands and exact-commit evidence exist.
- The existing `TODO.md` must be treated as a historical work list until each item is revalidated against source, test output, CI and runtime evidence.

## Safe next sequence

1. Correct the inaccurate overall status in `TODO.md` without deleting its historical task details.
2. Complete a read-only source inventory and compare the target app against Manty's current production web/Supabase contracts.
3. Remediate the Supabase project-reference mismatch only after configuration identity is independently confirmed.
4. Split browser and server Supabase clients; eliminate hardcoded secret fallbacks and add tests proving privileged keys are absent from client bundles.
5. Audit authentication/session issuance, RBAC, tenant isolation, RLS, local JSON persistence, demo data, payments and financial writes.
6. Port only compatible modules and workflows from Manty with migration/API/type mapping and regression tests.
7. Run exact-commit install, typecheck, unit/integration tests, production build, security checks and browser E2E in CI.
8. Review and merge only after exact-head evidence passes. Keep Production blocked until database/Edge parity, backup/restore, payment sandbox and negative/positive authorization tests are verified.

## Current release decision

`SOURCE_RECONCILIATION=IN PROGRESS`  
`TEST_COVERAGE=NOT VERIFIED`  
`PRODUCTION_GATE=BLOCKED / NOT CERTIFIED`

Last updated: 2026-12-01.

## Google AI Studio GitHub connection — verified 2026-12-01

- The intended repository already exists: `MantiqatiX/mantiqatiX`, default branch `main`. It contains application files including `src/App.tsx`, `src/main.tsx`, `server.ts`, `vite.config.ts`, `package.json`, and the root `TODO.md`.
- The message `The GitHub repository already exists` means AI Studio is trying to create a duplicate repository name. Do not click Create again, and do not delete or rename either repository.
- Official AI Studio documentation supports importing an existing repository from Build mode using **Add files (+) → Import from GitHub**, and documents two-way sync in **Settings → GitHub**.
- Google AI Studio staff guidance for a workspace that only shows Create new repository: download the app ZIP first to preserve unsynced edits; import the existing repository in Build mode; in the imported app open the GitHub panel → **More options** → push to the existing repository. Review the proposed file changes and overwrite warning before proceeding. If the imported files already match, the action may be **Link repository** and should not push changes.
- Select `MantiqatiX/mantiqatiX` → `main` for the primary workspace. `MantiqatiX/Manty` is supporting reference only.
- The current original workspace's exact repository binding cannot be restored through the create-only panel if it was disconnected; continue in the imported workspace once the source and diff are confirmed.
- No deletion, rename, overwrite, or push to `main` has been performed by this review.

## 2026-12-01 activity record

- Created `backup/pre-manty-reconciliation-20261201` at the pre-change main head.
- Created `integration/manty-reconciliation-20261201` and added this continuity file.
- Updated `TODO.md` on the work branch: prior `VERIFIED`, 100%, 99/99 and 23/23 claims are now explicitly historical and `NOT VERIFIED`.
- Merged documentation-only PR #1: https://github.com/MantiqatiX/mantiqatiX/pull/1 (merge commit `a8817ed155fab805c1a4a6479c20d4ddad8c7a58`).
- No application behavior or Production systems were changed. Build and runtime tests have not been run.


## Source hardening pass — 2026-12-01

### Confirmed Production identity (read-only Supabase project inventory)
- Active Production project: `MANTIQATIX FINAL`
- Verified project ref: `moyhiluyhjsujhwlyeuu`
- Project status: `ACTIVE_HEALTHY`
- Separate DEMO project: `lkijdgqanbqjudiducjt`
- This read did not change Supabase configuration, schema, data, Auth, grants, RLS, Storage or Edge Functions.

### Implemented on branch `fix/supabase-ref-client-safety-v2-20261201`
- Corrected the stale Supabase ref/URL in `src/lib/supabaseClient.ts`, `.env.example`, and the server's health/default URL configuration.
- Removed `SUPABASE_SERVICE_ROLE_KEY` access from the shared browser-importable Supabase client. It now only reads public anon/publishable key variables.
- Disabled legacy `/api/supabase/sync` and `/api/supabase/pull` routes with explicit HTTP 410 responses. The previous routes copied local JSON/seed state to Supabase or imported cloud records into local JSON, violating a single production source-of-truth.
- Disabled automatic background catalog writes from local JSON into Supabase.
- Added a Production startup guard requiring strong server-side session and backup secrets, and a strong Paymob HMAC secret when Paymob API credentials are enabled.
- Added `scripts/verify-source-safety.mjs`, `npm run verify:source`, and `.github/workflows/source-verification.yml` to check refs, shared-client key boundaries, disabled legacy sync paths and production secret gates, then run typecheck/build.

### Verification status
- Static source read-back confirmed the obsolete ref is absent in the three corrected files and the shared client no longer contains `SUPABASE_SERVICE_ROLE_KEY`.
- Exact-head CI run `46669327380` on PR #4 / commit `b13160edf6c54ecfa680256176398da0c35ca900` completed SUCCESS: dependency install, `npm run verify:source`, `npm run lint`, and `npm run build` all passed.
- The Vite build emitted a non-failing warning that a minified JavaScript chunk exceeds 500 kB. Track code splitting as a performance follow-up.
- This work is source-only. No Production database/data, Auth, grants, RLS, Storage, Edge deployment, payment, wallet, settlement or customer record was changed.
- Release decision remains `FULL_PLATFORM_GATE=BLOCKED / NOT CERTIFIED`.


## Branch refresh note — 2026-12-01

- The first hardening branch was retained for history but was not merged because its base became stale after CI infrastructure was merged. The same tested-in-source changes were reapplied to the new branch `fix/supabase-ref-client-safety-v2-20261201` from current `main` commit `1ff2826bc2dff2a0a5bd08e463dfa2572df71804`.
- Any old PR that targets the previous branch is superseded; do not merge it.


- CI infrastructure PR #3 merged: https://github.com/MantiqatiX/mantiqatiX/pull/3 (merge commit `1ff2826bc2dff2a0a5bd08e463dfa2572df71804`). It enables the source-verification workflow for future changes to server/Supabase config, package, or scripts.


## Merge checkpoint — 2026-12-01

- PR #4 merged to `main`: https://github.com/MantiqatiX/mantiqatiX/pull/4
- Merge commit: `df093154dc044b842f6d78c332b8ff99cfaed2b4`.
- Exact-head CI: run `46669327380` SUCCESS (install, source safety, TypeScript, production build).
- Static source guard: 13/13 read-back assertions passed before CI; the CI validator also passed.
- The first PR #2 was closed without merge because its base became stale; PR #4 is the clean merged replacement.
- Production Supabase remained read-only. No database/data/Auth/RLS/Storage/Edge/payment/wallet/settlement/customer records changed.
- Important remaining blockers: local JSON/seed-data runtime still exists in the R7 candidate; the full API route authorization matrix and runtime endpoint tests have not been completed; Supabase-authoritative runtime migration remains TODO; platform release remains BLOCKED / NOT CERTIFIED.


## R7 API security pass — 2026-12-01

- Static route inventory: 139 Express routes (49 GET, 66 POST, 11 PUT, 6 PATCH, 7 DELETE); 90 mutating declarations. A lexical marker scan found 69 mutating handlers without a recognized direct authorization/session marker; this is a triage indicator, not a confirmed-vulnerability count.
- Detailed findings and route examples: `docs/R7_API_SECURITY_INVENTORY_20261201.md`.
- Confirmed P0 patterns in the reviewed source include full-state JSON snapshot exposure; arbitrary full-state writes; caller-controlled `role`/identity in signed-token issuance with default `super_admin`; unguarded financial wallet writes with caller-provided actor/role; restore/import/rollback routes; identifier-only password recovery; and hard-coded admin fallback credential logic.
- Added an unconditional fail-closed Production startup block to the legacy R7 Express server, even when strong secrets are configured. The error identifies `R7_LOCAL_JSON_RUNTIME_NOT_APPROVED`. Non-production AI Studio/development preview remains available.
- Extended `scripts/verify-source-safety.mjs` to require the Production block.
- No Production data/schema/Auth/RLS/Storage/Edge/payment/wallet/settlement changes were made. No endpoint was exercised against Production.
- Next: replace the legacy route surface with current Manty Supabase Edge/RPC/RLS contracts, with per-route authorization/tenant tests. Do not remove the Production startup block until the migration and exact-head negative/positive runtime tests pass.


## R7 API containment and client-auth hardening — 2026-12-01

Working branch: `security/r7-api-auth-boundary-20261201`  
Pre-change backup: `backup/pre-r7-api-hardening-20261201`

- Static findings documented in `docs/R7_API_SECURITY_INVENTORY_20261201.md` are being contained before any further feature transfer from Manty.
- Disabled legacy full-state snapshot reads/writes, arbitrary state commit, client-controlled signed role-token issuance, local registration/email verification/identifier-only recovery, wallet snapshots/balance writes, caller-controlled financial writes, legacy backup import/verify/rollback, and security log/monitoring disclosures.
- Added a central Express denylist with 59 method/path locks returning HTTP 410 for legacy unscoped subscriber, sales, order, payment, billing, customer, settings, private-message, contact-read, WhatsApp, upload, realtime, campaign, signage, booking-read, platform-stage, grant, merchant-hub, telemetry, AI, CRM, business-mutation, ad, and subscription APIs.
- Kept public directory reads and selected intake routes separate; this is a containment layer, not a replacement for the planned Supabase API authorization model.
- Removed seeded Paymob/Gemini API key literals, admin password, customer/subscriber demo passwords. Customer auth now rejects empty passwords.
- LocalStorage no longer restores or persists auth roles; credential-bearing subscribers/customers are initialized with blank passwords and older customer credential storage is removed.
- Login UI no longer simulates Google OAuth from a typed email, auto-registers users with demo passwords, or pre-fills demo credentials. Customer/subscriber local login is explicitly disabled. Preview admin login requires a positive server response and is available only when `ENABLE_LEGACY_DEMO_AUTH=true` and `MANTIQATIX_PREVIEW_ADMIN_PASSWORD` are configured in non-production. The server already refuses Production startup unconditionally.
- Added static assertions for seed credentials, customer password checks, local auth state, server-verified admin login, sensitive route denylist and P0 decommission responses.
- PR #6 merged to `main` at `4c6cb1aac808b9acd3fe20d6a068868e02f0b669`; the `TODO.md` and this continuity file now record the successful exact-head CI run.

### Verification and remaining work
- Static GitHub read-back confirms the source edits are present, the 59-route central denylist exists, and credential defaults were blanked.
- Exact-head CI run `46674288169` on PR #6 / commit `b9ac9ddbc30a9d50892159f9fa7728336a7a7c0b` completed SUCCESS: install, source safety, TypeScript, and Vite build.
- The legacy preview data model is still local JSON/seed-based. This work does not claim Supabase-authoritative reads/writes are complete.
- No Production Supabase schema/data/Auth/RLS/grants/Storage/Edge Function/payment/wallet/settlement/customer records were modified.
- Full Production gate remains `BLOCKED / NOT CERTIFIED`.


## PR #6 merge and exact-head verification — 2026-12-01

- PR #6: https://github.com/MantiqatiX/mantiqatiX/pull/6
- Merge commit on `main`: `4c6cb1aac808b9acd3fe20d6a068868e02f0b669`.
- Exact-head workflow run: `46674288169` SUCCESS for source-safety validation, TypeScript and frontend build.
- The first run `46674101641` failed only because the source validator incorrectly required a hard-coded Supabase project ref in `server.ts` after legacy diagnostics were removed. The validator was corrected to require the ref in frontend/environment config and only forbid the obsolete ref in `server.ts`; second run passed.
- Warning-level dependency notices did not fail CI.
- No Supabase Production DB/schema/data/Auth/RLS/grants/Storage/Edge/payment/wallet/settlement/customer records changed.
- Runtime migration to Supabase Auth/Edge/RPC/RLS and per-route positive/negative endpoint tests remain open. Full Production gate remains `BLOCKED / NOT CERTIFIED`.


## Supabase contract mapping — 2026-12-01

- Added `docs/MANTY_SUPABASE_INTEGRATION_MAP_20261201.md` on `docs/supabase-integration-contract-map-20261201`.
- Read-only inventory of Production project `MANTIQATIX FINAL` (`moyhiluyhjsujhwlyeuu`) observed 138 public tables, 317 migrations, 43 Edge Functions, 10 businesses, 10 branches, 34 membership rows, 49 catalog items, 30 catalog prices, and 965 public directory listings.
- Mapped current deployed Edge contracts: `public-catalog`, `catalog-admin`, `order-create`, `order-status-update`, `business-register`, `business-branch-admin`, `business-approval`, payment/subscription and settlement handlers.
- Confirmed `catalog-admin` manually validates Bearer Auth and active memberships even though gateway `verify_jwt=false`. `public-catalog` is read-only and applies publication/branch/price/contact visibility checks. `order-create` verifies non-anonymous Auth, membership, server-side price calculations and idempotency before RPC.
- `catalog-admin` price upsert currently returns 503 pending RC486 Production verification; do not bypass.
- Current Supabase security lint: zero critical issues in the returned snapshot, but warning counts include 1 anon-executable SECURITY DEFINER, 66 authenticated-executable SECURITY DEFINER, 92 anonymous-policy findings and leaked-password protection disabled. These are triage counts, not confirmed exploitable issue counts.
- The map and this ledger are documentation-only. No Production DDL, rows, Auth, RLS, grants, Storage, Edge Functions, payment, wallet or settlement configuration was changed.
- Next implementation should begin with the Supabase Auth + membership session client and a strictly read-only public catalog integration; authenticated catalog writes follow only after per-role negative/positive tests and price-write release verification.


## GitHub Pages static-site deployment repair — 2026-12-02

- Task: resolve the reported white screen at `https://mantiqatix.github.io/mantiqatiX/`.
- Confirmed repository: `MantiqatiX/mantiqatiX`; default branch `main`; pre-change main head `bfd4dc47ae829e6c979bb8685565b2ac9819c0b1`.
- Source finding: root `index.html` references `/src/main.tsx`, which is a Vite development entry and not the built production asset. The repository had only `.github/workflows/source-verification.yml`; no workflow built and deployed the `dist` output to GitHub Pages.
- Working branch: `fix/github-pages-project-deployment-20261202`, created from the recorded main head. Main remains unchanged.
- Changes staged on the working branch:
  - `vite.config.ts`: set Vite `base` to `/mantiqatiX/` only when `GITHUB_PAGES=true`; keep `/` for development/Vercel.
  - `.github/workflows/deploy-github-pages.yml`: run source safety, TypeScript and production build; upload `dist` and deploy Pages on pushes to `main`; run the Pages-targeted build on pull requests but skip deployment there.
- PR #18 was merged by squash to `main` at `d9de76c63acde9d3649f42cf6af089f1ead3ec62`.
- Exact-head PR CI run `46833544488` on `51b7e2edcae3f3cdb6a8bcd22537dfa3a34a43c3` completed SUCCESS: source safety, TypeScript and the Pages-targeted Vite build passed.
- Main deployment run `46833692064` on merge commit `d9de76c63acde9d3649f42cf6af089f1ead3ec62` completed SUCCESS. The deploy log reports `Reported success!` and resolves the live URL to `https://mantiqatix.github.io/mantiqatiX/`.
- Current status: `PASS — CI AND GITHUB PAGES DEPLOY`; direct independent browser rendering on the user's phone remains `NOT VERIFIED`.
- Hosting boundary: GitHub Pages is static hosting and does not run Express `server.ts` or legacy `/api/*`. A successful frontend render does not certify backend APIs, merchant auth, catalog writes or Production readiness.
- No changes to main, PR #17, Supabase Production, Vercel Production aliases, database/Auth/RLS/Storage/Edge Functions, payments, wallets or customer/business records.


## PWA project-base-path hardening — 2026-12-02
- Work branch: `fix/pages-pwa-basepath-20261202`, created from current `main` after successful PR #18 deployment.
- Scope: mobile viewport, Vite base-aware manifest/icon metadata, base-aware service-worker registration and scope-relative service-worker asset/cache/navigation/notification URLs.
- Reason: PR #18 corrected production bundling and deployment to `/mantiqatiX/`, but the checked-in PWA files still used origin-root paths (`/`), and the viewport remained fixed at 1360px.
- Release safety: keep `main` unchanged until exact-head PR CI passes; do not touch Supabase Production, Vercel Production, customer records, payment or financial data.
- Verification required: source safety, TypeScript, GitHub Pages build, then browser checks for HTML, JS/CSS assets, manifest, service-worker registration and mobile viewport.
- Current status: `IMPLEMENTED / NOT VERIFIED` pending exact-branch CI and browser confirmation.

## 2026-12-02 — Public Pages demo-data safeguard
- Work branch: `fix/public-pages-seed-data-gate-20261202`.
- Current root app's `AppContext` loads `INITIAL_BUSINESSES` / `INITIAL_PRODUCTS` and falls back to browser localStorage. The root GitHub Pages deployment is a static Vite artifact and does not run the Express API in `server.ts`; it cannot safely represent that local state as the live public directory.
- Public Pages build now renders a dedicated readiness page when `import.meta.env.BASE_URL === '/mantiqatiX/'`. The Vercel/local preview build (base `/`) continues to use the existing development application.
- Added a post-build verifier requiring the readiness page and correct base path, and rejecting known seeded business/subscriber markers from public JS assets.
- Exact-head CI and runtime/browser checks are required before marking VERIFIED. This is a public-site content guard, not the Supabase/public-directory integration.
- Production Supabase, RLS/Auth, Storage, Edge Functions, payments, wallets, and customer/business records remain untouched.
- Global release gate remains `FULL_PLATFORM_GATE=BLOCKED / NOT CERTIFIED`.

### Public Pages verifier correction — 2026-12-02
- Exact-head Pages CI run 46862900654 initially failed the new verifier because the public output still contained biz_alnoor_pharmacy and biz_horizon_coffee. The check worked as intended and prevented artifact upload/deployment.
- Replaced the runtime branch inside the full application with a separate src/public-pages.tsx entry selected by a Pages-only transformIndexHtml hook in vite.config.ts; src/App.tsx was restored byte-for-byte from main.
- The public verifier still rejects known demo record identifiers. The next exact-head Pages run must prove the dedicated entry actually excludes them.
- Vercel/local Preview remains on src/main.tsx; no backend or Production data changes.

### Final Pages entry details — 2026-12-02
- Dedicated public entry now registers the service worker using Vite BASE_URL and the same subpath scope. The post-build verifier additionally requires manifest.json and sw.js, checks manifest id/start_url/scope are relative, confirms the full demo entry was replaced, and validates the scope-relative v14 service worker is present.
- Local/Vercel Preview remains on the existing main entry. No change to Supabase or live data.

## Public GitHub Pages deployment verified — 2026-12-02
- PR #20 merged: https://github.com/MantiqatiX/mantiqatiX/pull/20
- Main merge commit: `78c4c99bdd71ff4e95df2d2ec8e75259c0f0d45f`.
- Main deployment run `46864088343` completed successfully: source safety, TypeScript, Vite build, public Pages bundle verifier, artifact upload and Pages deploy all passed.
- Public Pages now intentionally serves the separate Arabic readiness page instead of bundling the demo AppContext or local seed activities/products. This is a data-safety state, not the directory/catalog launch.
- Vercel/local Preview app remains on `src/main.tsx`; no Supabase Production/Auth/RLS/Storage/Edge/payments/customer records were changed by PR #20.
- Runtime browser and phone verification remain pending because the public Pages URL was not accessible to the remote inspection tool. Ask the user to verify the rendered readiness page on a phone; do not claim visual testing passed.
- Full release remains blocked pending approved public listing source/consent, real directory/catalog integration, and API/auth acceptance gates.


## 2026-12-02 — DEMO integration refreshed over latest main
- Created `integration/demo-supabase-current-main-20261202` from current `main` commit `d878c0f47ae6aa7610703591cc1dd124fb2b5c62` rather than merging the stale PR #17 branch (90 commits ahead / 11 behind, divergent history).
- Transplanted PR #17's scoped DEMO integration files and tests while preserving the merged GitHub Pages deployment/public holding page, PWA paths, case-insensitive repository-path normalization, and public bundle verifier.
- Merged the Vite config changes manually: retain the Pages-only `/mantiqatiX/` base and public entry transformer; use `import.meta.dirname` for the alias. Merged package scripts so `npm test` and `verify:pages-public` both remain available.
- Exact-head CI for this refreshed branch is pending. The original PR #17 run `46803686977` passed 173 tests, TypeScript and build on its older head, but does not certify this refreshed branch.
- Release boundary unchanged: read-only DEMO directory/Auth/customer slices only; merchant/admin capabilities remain closed pending backend contract coverage and authorized browser tests. Production Supabase resources and financial/customer data remain untouched.

 
## 2026-12-02 — Public DEMO checkout integration
- PR #21 now includes an isolated read-only DEMO public-directory path, customer Supabase Auth + membership checks, private catalog read adapter, and a dedicated async customer checkout path through `demo-order-create`.
- Public storefront checkout requires a verified customer session, explicit branch ID, safe request projection, and server response parsed by `parseDemoOrderConfirmation`. The server (not browser cart totals) calculates price. A stable client idempotency key is reused for identical retry payloads.
- Public DEMO does not enter the local order, `/api/orders`, sales, commission, wallet, or Paymob paths. WhatsApp handoff is a link generated only after server confirmation; no payment is collected.
- DEMO directory/current-business selection and DirectoryView exclude local seed/stale browser records. Public directory must remain empty until backend publication consent and item visibility/price permissions are approved.
- UI merchant login and Super Admin remain closed; the live-operations sample order handler is async and refuses public read-only storefronts.
- CI for the prior exact code head `5f867431a6d9d495d400ca392ccfe0f0c846ec74`: source safety PASS, 173/173 tests, TypeScript PASS, Vite build PASS, Pages build PASS, case-insensitive redirect test PASS, public demo-bundle verifier PASS. A new source-safety assertion is being added for the legacy live-operations caller; validate that exact new head before merge.
- DEMO function deployment is already active as `demo-order-create` v5 with `verify_jwt=true`; branch sources match the live function. The DB RPC is executable only by `service_role` and server-calculates prices. No order has been created because business/item publication gates remain unset.
- Old divergent PR #17 was closed as superseded by PR #21. PR #21 remains Draft; issue #15 remains open for the rest of the P0 API/backend migration and authorized browser acceptance. No Production DB/Auth/RLS/Storage/Edge/payment/wallet/finance changes.


## 2026-12-02 — Full-state Production persistence retirement

- On `integration/demo-supabase-current-main-20261202`, removed AppContext's legacy `GET/POST /api/production-state` calls, full-snapshot browser storage baseline, and automatic full-state autosave. The R7 server explicitly returns HTTP 410 for those routes; the frontend must no longer rely on them.
- The context no longer claims `isOfficialLiveProduction: true`; the Production commit action returns `success: false` until a valid Supabase production persistence contract is implemented. Local preview data must not be advertised or committed as Production.
- The enterprise dashboard and five-phase control panel no longer show unsupported 100% / official-Production claims. The five-phase panel's caller-selected role/user JWT issuance and legacy security-scan route have been disabled; the UI returns a blocked message instead of issuing or displaying a token.
- Added source-validator assertions for the above. The first run exposed the separate remaining role-token/security-scan handler; removed it, and CI is pending on the updated head.
- PR #21 stays Draft. Do not merge or deploy on the strength of code inspection; rerun source safety, unit tests, TypeScript, Vite build, Pages build and public bundle checks on the exact final head.
- Remaining AppContext dependency at the captured head: 45 distinct legacy method/path templates. See PR #23 and `docs/FRONTEND_API_MIGRATION_MATRIX_20261202.md` for the route-by-route migration plan.
- No Production Supabase schema/data/Auth/RLS/Storage/Edge Functions, Vercel Production, payments, wallets or customer/business records were changed.


## 2026-12-02 — Production Phases panel containment

- Removed the legacy R7 phase-status endpoint and realtime EventSource connection from ProductionPhasesControlPanel. The server's /api/production/phases-status is retired with HTTP 410; the UI now states that no verified phase report/realtime contract is connected.
- The panel no longer uploads to the local R7 store or invokes the old WhatsApp Cloud dispatch route. Image upload remains blocked pending a Supabase Storage contract. WhatsApp is a user-initiated wa.me handoff only, and the UI does not claim platform send/delivery.
- Backup create/restore/import/download operations are blocked until a privileged, tested Supabase backup/restore workflow exists. No local JSON snapshot can be represented as an official Production backup.
- Removed the obsolete 22-table .data/production-live-db.json explorer and unverified 15/15, 100%, live SSE, HMAC, backup, and PWA completion labels. PWA installation and offline behavior still require device testing.
- Added source safety assertions covering these boundaries. Exact code head 32bef7046d9cfa8236d06c5ae26dcba64e072896 passed Source Verification #157 (173/173 unit tests, source safety, TypeScript and Vite build) and Pages #73 (source safety, path casing, TypeScript, Pages build, public bundle verifier). PR-only artifact/deploy steps were skipped.
- PR #21 remains Draft. No Production Supabase/Vercel Production resources, auth/RLS/storage/Edge Functions, payments, wallets, settlements or customer/business records were altered.


## 2026-12-02 — Non-DEMO client order flow fail-closed

- The shared AppContext checkout handler retains only the public DEMO path through authenticated `demo-order-create`; non-DEMO order submission now returns a blocked message until the current approved `order-create` contract is wired with Auth, membership, business/branch scope, server pricing and idempotency.
- Removed local `createLivePlatformOrder`, generic `POST /api/orders`, client-side commission calculation/deduction, wallet snapshot writes and automatic client-created sale records from the checkout handler. Client cart state is no longer treated as confirmed persisted order/financial state.
- Order status still calls the legacy endpoint and is not yet migrated; other wallet operations elsewhere are also not certified. Do not turn them on until verified Auth/membership and audited server-side ledger functions are used.
- Source validator now asserts the DEMO server path and blocks the legacy client order/finance side effects. Exact code head `8cccaca2671783344258b90e64cdbc8d21b737d0` passed Source Verification #161 (173/173 tests, source safety, TypeScript, Vite build) and Pages #77 (source safety, path casing, TypeScript, Pages build and public bundle verifier). PR-only deployment steps were skipped.
- Current AppContext inventory is 58 `/api/*` call sites / 42 distinct method-path templates; PR #23 matrix was refreshed. PR #21 remains Draft. Production data/services were not modified.


## 2026-12-02 — Wallet and admin ad-grant fail-closed hardening

- AppContext.performWalletTransaction now fails closed with an explicit Arabic message. It does not run the local wallet ledger engine, change balances/transactions/credit usage, or call the retired wallet API. WalletModal shows a visible Production-backend-unavailable banner, calls no browser Paymob-intention endpoint, and labels displayed balances as local preview data only.
- Sector package upgrades and wallet credit-limit changes now return failure instead of changing business or wallet state locally. Free admin ad grants also return failure rather than publishing a local ad without a verified journal entry.
- AdminQuickActionModal no longer deducts a subscriber's local walletBalance or marks the business verified when creating a boosted ad; the operation is blocked until the server authorizes the ad and matching ledger entry atomically.
- Source validator assertions cover all of these boundaries. Exact code head `37faf80adee20041f42f6172eec7004e698cf895` passed Source Verification #172 (173/173 unit tests, source safety, TypeScript, Vite build) and Pages #91 (source safety, case-insensitive path checks, TypeScript, Pages build, public bundle verifier). The PR Pages artifact/deployment steps were skipped.
- Current AppContext scan: 55 `/api/*` call sites / 41 distinct method-path templates. `POST /api/orders` and `POST /api/wallets/transaction` have been removed from AppContext. PR #23 matrix refreshed.
- Outstanding: actual Supabase financial journal/ledger and order-create/status contracts remain unintegrated. Do not claim wallet balances or Production data are live, and do not enable these UI actions until positive/negative authorization tests pass. No Production resources were changed.


## 2026-12-02 — Legacy order status transition fail-closed

- AppContext.updateLiveOrderStatus returns an explicit failure and no longer changes local liveOrders or calls the retired `/api/orders/:id/status` route.
- The Live Operations modal removes status-transition buttons and displays a message that order status changes await the approved `order-status-update` contract with verified actor membership, business/branch scope and allowed transition tests.
- Added Source Safety assertions for both the context handler and the disabled UI controls. Exact head `ebd7f79fa9b6ea792476ca2ecb7f94a2bed4038b` passed Source Verification #177 (173/173 unit tests, source safety, TypeScript and Vite build) and Pages #99 (source safety, Pages casing, TypeScript, Pages build and public bundle verifier). PR-only upload/deploy was skipped.
- Current AppContext scan: 54 `/api/*` call sites / 40 distinct method-path templates. POST `/api/orders`, POST `/api/wallets/transaction` and PUT `/api/orders/:id/status` are no longer referenced.
- Actual `order-status-update` remains unintegrated; no order status is reported as persisted until a valid server response is returned. Production resources and financial/customer/business records were not changed.
