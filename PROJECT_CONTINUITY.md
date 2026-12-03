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


## 2026-12-02 — Public directory Pages hostname alignment
- Read-only inspection confirmed Production project `moyhiluyhjsujhwlyeuu` has `public-catalog-directory` ACTIVE at version 22; its CORS allowlist and default image asset base still referenced the legacy GitHub Pages host from before the account migration.
- Added the deployed function source and shared modules to `supabase/functions/public-catalog-directory/` on `fix/public-directory-pages-origin-20261202`.
- Updated the tracked source to use `https://mantiqatix.github.io` as the canonical CORS origin/fallback and `https://mantiqatix.github.io/mantiqatiX/` as the image base. Removed the retired pre-migration hostname from the tracked CORS allowlist.
- Added `npm run verify:public-directory-paths` and included `supabase/**` in source-verification triggers.
- No Edge Function deployment was made. Active Production remains version 22. Any deployment must be separately reviewed and authorized after CI and a smoke test.

### 2026-12-02 — Migrate default public directory assets into primary repository
- Confirmed the 18 legacy SVG paths referenced by Production `public-catalog-directory` were absent from `MantiqatiX/mantiqatiX` but present in `MantiqatiX/Manty/apps/catalog-frontend/public/legacy/`.
- Copied the matching verified SVG files into `public/legacy/activity/` and `public/legacy/activities/` on the PR #22 branch. No other Manty application code was copied in this asset transfer.
- Extended `verify:public-directory-paths` with an exact required-file list so future deletions/renames fail CI.
- The Production Edge Function v22 still has the old image base until a separately reviewed deployment; the branch source points to the new Pages path. No Supabase writes/deployment occurred.

## 2026-12-02 — Gated public-directory landing for GitHub Pages
- Work branch: `feat/public-pages-live-directory-gate-20261202`, created from `main`.
- Added `src/lib/publicPagesDirectory.ts` and its tests. The mapper accepts only the read-only `PUBLIC_DIRECTORY_READ_ONLY` response, active and explicitly published customer businesses or official platform showcase cards, current active prices with an explicit display flag, available items, and contact fields with both public-contact consent flags.
- Added `src/components/public/PublicDirectoryLanding.tsx` and routed the Pages-only entry `src/public-pages.tsx` through it. The page is read-only, searches and filters activities, displays 20 initially with “عرض المزيد”, and shows catalog details and consented contact information. Failures never fall back to seed/demo data.
- Launch control: `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED` defaults to false. Pull-request builds force false. The Pages workflow uses only `VITE_SUPABASE_ANON_KEY` and the anon key is never substituted with a service-role credential.
- Updated the public Pages bundle verifier to require the read-only directory client and reject known demo markers and privileged-secret references. Added the response-mapping test to Pages and source-verification workflows. Pages deployment now occurs only from `main`.
- Added `docs/PUBLIC_PAGES_DIRECTORY_RELEASE_GATE.md` with the required deployment, CORS smoke-test and activation sequence.
- Current state: `IMPLEMENTED / CI PENDING`; this branch has not yet been validated by PR CI or merged.
- Production release remains closed: the tracked Edge Function source being updated does not deploy it. Keep the feature flag off until the active Production function is separately reviewed/deployed and the canonical-origin GET smoke test passes.
- No Production Supabase resources, data, Auth, RLS, Edge Functions, payments, wallets, settlements, Vercel Production or public listing records were changed.


## 2026-12-02 — Additional public Pages release hardening
- Read-only inspected the live Supabase project `MANTIQATIX FINAL`: `ACTIVE_HEALTHY`; `public-catalog-directory` deployed version 22, active, `verify_jwt=false`.
- The live v22 handler still whitelists only the former GitHub Pages host and points fallback images at the former project path. The repository-tracked version has the canonical `https://mantiqatix.github.io` CORS origin and `/mantiqatiX/` image paths, but has not been deployed. This is an actual activation blocker, not a hypothetical one.
- Hardened the new public Pages client to send the publishable key only in `apikey`; it no longer duplicates the key into `Authorization` as though it were a user JWT.
- Added an independent `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED` activation gate. Both this and `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED` must equal `true`; PR builds force both to false. This prevents accidental visibility while Production still serves old CORS configuration.
- Fixed `findCurrentPrice` after pre-PR source inspection found a duplicated declaration and missing filter closure. PR CI must still validate the latest head.
- Status: `IMPLEMENTED / CI PENDING`; full launch remains blocked by the Production Edge Function release/smoke test, plus authorized browser acceptance. No Supabase Production resources or data were changed.


## 2026-12-02 — Read-only public catalogue readiness snapshot
- Aggregate-only query against Production `MANTIQATIX FINAL` (no names, phone numbers, or record contents retrieved): 1 active non-test tenant; 10 active public-directory businesses with active provider profiles; 10 with active branches; 10 owner-published.
- The selected-branch visibility query found 47 active and available catalog items, 12 current explicitly visible price rows/items across 1 business. These counts do not mean all 47 items will show a price; price visibility is separately controlled.
- Zero businesses currently satisfy both the public-contact opt-in flag and verified consent audit flag. Public pages must therefore show no phone, WhatsApp, address, or maps contacts until business owners complete the explicit consent flow.
- This is only a timestamped aggregate data snapshot. It does not grant permission to publish the records or replace the required CORS and browser smoke tests.


## 2026-12-02 — Pages workflow secret boundary correction
- A source review caught a GitHub Actions expression that could have fallen through to the production Actions secret when an empty value was chosen for pull requests. It was corrected before any PR workflow run was visible; the new expression supplies the publishable key only when `github.ref == refs/heads/main` and the event is not `pull_request`, otherwise it supplies an empty string.
- Added `scripts/verify-pages-workflow-safety.mjs` and wired it into the Pages and source-verification workflows. It checks both explicit launch gates and the non-PR/main-only public key boundary.
- Added response mapper safeguards for Google Maps and WhatsApp hostnames and tests that reject untrusted hosts; official-showcase cards without owner catalog publication are also asserted to contain no items.
- Seven focused mapper/launch-gate tests are present. CI has not been observed for the latest PR head, so all test/build status remains `NOT VERIFIED` until GitHub Actions reports results.


## 2026-12-02 — Align client price mapping with deployed Edge response
- Inspected the live `public-catalog-directory` v22 source and found its returned price projection intentionally includes only `catalog_item_id`, `branch_id`, `currency`, and `unit_price`; the handler prefilters active status, effective dates, selected-branch scope and item `show_price` before projection.
- Updated `findCurrentPrice` to validate this exact response shape, prefer branch-specific rows, and revalidate status/effective dates whenever optional metadata is present.
- Updated tests to use the actual sanitized price response and added a negative test for optional inactive/future/expired price metadata.
- Extended `verify-pages-public-build.mjs` to require `apikey` only (no Authorization bearer header) and the separate CORS verification flag.
- Eight focused mapping/launch-gate tests are present. CI remains `NOT VERIFIED` because the GitHub connector currently returns no Actions runs or status checks for this PR head.


## Public Pages release work — 2026-12-02

- Primary branch under review: `feat/public-pages-live-directory-gate-20261202`; PR #27 remains open and draft: https://github.com/MantiqatiX/mantiqatiX/pull/27.
- A production data response supplied in this session showed phone numbers embedded in free-text business descriptions even while the dedicated audited public-contact fields were false. This was a real response-level disclosure path, not merely a speculative source concern.
- Added `supabase/functions/public-catalog-directory/_shared/public-text-visibility.mjs` and applied `sanitizePublicText` to public business bio/provider description, item names/descriptions, and display labels. Added sanitizer regression tests to `src/lib/publicPagesDirectory.test.ts`.
- Separately deployed `public-catalog-directory` to Supabase Production as active v24 on 2026-12-02, preserving the existing `verify_jwt=false` contract. Read-back confirmed v24 contains the sanitizer integration and canonical origin. No SQL, data, Auth, RLS or Storage changes were made.
- Isolated Node sanitizer tests: 3/3 PASS. Full repo CI, Deno type-check and full Pages build are NOT VERIFIED; current PR head `1d5d5328ddcac393bc11cd723ac223d126d72b9f` had no workflow runs or status checks visible when queried.
- Post-v24 browser-origin GET/OPTIONS and exact CORS headers remain NOT VERIFIED. Keep both public directory GitHub variables false; do not merge/activate until the remaining browser and CI gates pass.
- Full platform release remains `BLOCKED / NOT CERTIFIED`; this work only prepares the separate public read-only directory.

## Public directory v25 follow-up — 2026-12-02

- Fixed the sanitizer regression test import path to correctly resolve the root `supabase/` directory from `src/lib`.
- The added international phone test exposed a gap for spaced international formats; the rule was expanded and deployed as Production Edge Function version 25. Active metadata and source read-back confirm v25.
- 3/3 isolated Node sanitizer checks passed locally against the v25 sanitizer implementation. This does not certify the complete repo tests or Deno compile.
- Latest PR #27 head after the source/test fix: `b76aca6bc1c6fc48cf8e0154d0c179160c4140aa`; PR remains draft and unmerged. GitHub returned no Actions runs/status checks.
- No post-v25 endpoint request or browser-origin CORS evidence is available yet. Keep the public Pages feature flags disabled. Full platform gate remains `BLOCKED / NOT CERTIFIED`.

- Local verification follow-up: the Pages workflow secret/activation guard passed when executed against the current workflow contents; the CORS header logic passed 3/3 isolated checks. No live network CORS test or GitHub Actions run was returned, so launch remains blocked pending those external verifications.

## 2026-12-02 — Exact-head CI verification follow-up (20:00 UTC)
- `PASS — PR #27 HEAD`: commit `60c1612f10e9c1425b57fe9474bba715cad3d2b0` has successful GitHub Actions runs: source verification #203 (`46940244629`) and Pages workflow #127 (`46940244624`).
- `PASS — 11/11 directory tests`: all publication, consent, price, read-only response, CORS gate, host-validation and text-sanitizer tests passed.
- `PASS — source verification`: Pages release/secret guard, source-safety checks, public-directory path verification, Deno Edge Function type-check, TypeScript validation and production frontend build all completed successfully.
- `PASS — Pages PR build`: case-normalization checks (8 cases), TypeScript, static Pages build and public-bundle checks passed. PR build log confirms both launch flags were `false` and the anon key was empty; artifact upload and deploy were correctly skipped for the `pull_request` event.
- Supabase Production project remains `ACTIVE_HEALTHY`; `public-catalog-directory` is active at version 25 (`verify_jwt=false`). Read-back confirms the canonical CORS origin and `/mantiqatiX/` asset base in deployed source.
- Live origin GET/OPTIONS HTTP headers still have not been captured. The container could not resolve the Supabase hostname, and no invocation of this function appeared in `function_edge_logs` during 18:00–20:00 UTC on 2026-12-02.
- Keep both launch variables false and PR #27 unmerged until a browser-origin GET returns HTTP 200 with `accessMode: PUBLIC_DIRECTORY_READ_ONLY` and the exact canonical `Access-Control-Allow-Origin` header. The PR's CI status is now PASS; only the live/browser release gate remains for this directory work.


---

## 2026-12-03 — Verified current-main checkpoint and next gate

- Current primary repository head: `MantiqatiX/mantiqatiX` / `main` at `ec31cb0a6722ae167c5aa8a0241e875c607b45e2`.
- PR #38 is merged; PR #39 is closed unmerged. The merged price implementation uses a transaction-scoped item/branch version lock and unique item/branch/version constraint. Owner price writes require a selected branch and currently use EGP; no public-price consent flag is changed by a price edit.
- PR #38 source verification run `46995632922` passed source safety, public directory privacy/CORS checks, Deno type checks, metadata-preservation, authentication, branch-scope, branch-switch, price-version-lock, TypeScript and frontend build checks.
- Main GitHub Pages deployment run `46996395531` succeeded from `ec31cb0`. The canonical site `https://mantiqatix.github.io/mantiqatiX/` returned HTTP 200; a missing path returned HTTP 404 and the custom fallback handler was verified.
- The deployment's live public-directory check passed OPTIONS=200 and GET=200 with exact canonical CORS. The checked response contained 10 approved businesses, 47 public active/available items and 12 explicitly public prices. Zero profiles passed both audited public-contact consent flags, so all phone/WhatsApp/address/map fields must remain hidden until consent is recorded.
- Pages build output reported an empty `VITE_SUPABASE_ANON_KEY`; this is not currently a failure: the public directory adapter omits `apikey` when no key is provided and the live GET check passed without it. Reassess only if the Edge Function contract changes.
- Current `main` includes secure owner profile/item edits, branch switching and branch-scoped price updates. Presence and CI contracts do not replace authorized human browser acceptance of owner OTP and write flows.
- P0 issue #15 remains open. PR #25 is Draft and diverged from current main (55 ahead / 13 behind at the last comparison). The next runtime integration must be reconciled onto current main in an isolated branch; no blind merge, no Production DB/Auth/RLS/Edge/payment/financial mutation, and no Preview acceptance claims without authorized browser testing.
- GitHub branch metadata reports `main` as unprotected (`protected=false`). Branch ruleset configuration remains a governance blocker; do not treat this documentation PR as a substitute for branch protection.
- Current Pages bundle is 535.07 kB minified, above Vite's 500 kB warning threshold. Track code splitting as P1.

### Next exact sequence
1. Enable reviewed-PR / required-check protection for `main` through GitHub repository settings or a ruleset.
2. Reconcile PR #25's approved DEMO runtime changes against current `main`, retaining the separate public Pages entry and current owner/catalog work; resolve conflicts by contract, not wholesale overwrite.
3. Run exact-head source/unit/Deno/TypeScript/build checks and recheck the Preview deployment from the reconciled branch.
4. Obtain authorized human browser acceptance for guest directory, customer OTP, owner OTP, branch switch, item metadata edits, EGP price edits and manual WhatsApp handoff.
5. Keep merchant/admin operations, orders/status, finance/wallet/payments and full Production blocked until each has a verified server-side contract and positive/negative authorization tests.

**Release decision:** `PREVIEW_FRONTEND=READY`; `PREVIEW_BACKEND=NOT VERIFIED / NOT ACCEPTED`; `PUBLIC_PAGES_DIRECTORY=LIVE READ-ONLY`; `FULL_PRODUCTION=BLOCKED / NOT CERTIFIED`.

Last updated: 2026-12-03.

---

## 2026-12-03 — Post-deployment source, DEMO privacy and Preview reconciliation

### Main and GitHub Pages
- Main application head before this documentation update: `cb19cc0b17916c766556931eeb3bfd614251a95e`.
- PR #42 merged the lazy owner portal split and isolated GitHub Pages concurrency. The public landing chunk is 266.58 kB; owner portal is separate at 270.62 kB. PR #42's source and Pages PR checks passed.
- PR #43 merged DEMO purchase-catalog privacy gating. Source run `47001579333` and Pages PR run `47001579243` passed on its exact head.
- Main Pages deployment `47001770061` succeeded from `cb19cc0`; canonical URL HTTP 200, unknown project path HTTP 404 and normalization fallback verified.
- Live Production public directory remains read-only and consent-gated; current live smoke counts remain 10 businesses, 47 public items, 12 explicitly public prices, zero audited public-contact profiles.

### DEMO Supabase function
- Isolated project `MantiqatiX-DEMO` (`lkijdgqanbqjudiducjt`) was ACTIVE_HEALTHY before deployment.
- Deployed `demo-public-catalog` v6, keeping its previous `verify_jwt=false` mode. Its response now derives business and branch phone/address fields exclusively from the shared audited-contact helper. The helper requires both owner opt-in and server-written audit verification; catalog publication alone does not reveal contact details.
- Deployed files read back byte-for-byte equal to main: `index.ts`, `guards.ts`, `contact-visibility.mjs`.
- No DB schema, DB rows, Auth/RLS policy, Production Edge Function, payment, wallet or finance record was changed. Current DEMO state has one active business, no published catalog, no contact opt-ins and no verified contact audits. One branch has contact data stored, but it remains hidden until both flags are true.
- Direct HTTP POST invocation was not available in the connected Supabase action set; the deployed source read-back, source-contract test and unit tests are the verification evidence. Do not overstate this as a live request/response smoke test.

### Vercel Preview / P0 issue #15
- PR #25 remains Draft. Latest compare: 55 commits ahead / 19 behind main.
- Vercel deployment `dpl_7dyboYJDawWqmaDwRCkr39hcXZS3` is READY but references commit `e1e6eb79c4bdd4ec416683ba577de4184878e9e9`, while PR #25 head is `2b6b0998988d1dba774096ebb8c9bceb8456d6f5`. The Preview is not built from the PR's current head.
- Build output: one 2,580.92 kB JS chunk (gzip 629.97 kB), with Vite's >500 kB warning. Vercel SSO prevents unapproved visual/browser checks; no authorized human acceptance has been supplied.
- Do not merge PR #25 wholesale. Create a clean branch from current main and reconcile its approved Auth/membership, read-only storefront, scoped catalog and isolated DEMO order flows one contract at a time.

### Supabase advisor review
- Latest `get_issues` checks completed with zero CRITICAL findings on both projects.
- Warning-level findings: DEMO — 1 anon-executable SECURITY DEFINER, 38 authenticated-executable SECURITY DEFINER, 379 RLS initplan/performance findings, 28 multiple-permissive-policy findings. Production — 1 anon-executable SECURITY DEFINER, 66 authenticated-executable SECURITY DEFINER, 377 RLS initplan/performance findings, 28 multiple-permissive-policy findings, and 92 anonymous-access policy findings.
- The shared `get_mnty_targeted_advertisements` SECURITY DEFINER RPC was inspected: its output is active/approved, in-window advertisement creative and target fields, with result limit clamped 1–50. It appears intentionally public. Preserve this warning for individual review; do not revoke blindly.

### Governance and acceptance
- GitHub still reports `main.protected=false`. Enable required PR reviews/checks through repository settings/rulesets.
- OTP/customer/owner browser flows, branch switching, edits, and manual WhatsApp handoff still need authorized UI acceptance.
- Full Production remains BLOCKED / NOT CERTIFIED for orders, admin operations, finance, wallet, payments, backups and disaster recovery.

Last updated: 2026-12-03.

---

## 2026-12-03 — AI Studio Build-style workspace shell

- Work branch: `feat/ai-studio-workspace-shell-20261203`, based on current `main`.
- Re-read the primary project continuity instructions and the full current TODO. Checked the supporting `MantiqatiX/Manty` continuity, session-log and TODO registers; no AI code-editor or sandboxed preview module was imported into this source-only UI pass.
- Source audit found an existing `admin_ai_studio` tab calling `POST /api/ai-studio-assist`, while the server's legacy-route lock deliberately returns HTTP 410 for that endpoint. The previous form also implied real Gemini execution and returned a fallback success-shaped response. That misleading client call and state were removed.
- Added `src/components/admin/AdminAiStudioWorkspace.tsx`, mounted only when the authenticated admin opens `admin_ai_studio`. The shell provides collapsible project/assistant panels, preview/code/changes surfaces, and desktop/tablet/mobile viewport controls.
- Added read-only public GitHub source browsing to the workspace: the UI reads the recursive tree of the public `main` branch and fetches bounded raw text files. Paths are restricted to source, selected docs/scripts and allowlisted root config files; `.env`, data, secret, build and dependency paths are excluded. No OAuth token, private-repository access, or write method is present.
- The center code surface now supports in-memory local drafts: users can edit the selected public source file in a textarea, compare original and draft side by side, and discard/reset the draft. It is not a syntax-aware IDE and does not persist, save, push, or execute changes. The Gemini assistant can receive the selected draft as context.
- Corrected the source-path allowlist regex and expanded `verify:ai-studio-workspace` to check pinned public endpoints, path/size bounds, and absence of auth/write methods.
- Added `supabase/functions/ai-studio-assist` as source-only server integration. It verifies the bearer token through Supabase Auth, requires an active global platform-root `SUPER_ADMIN` membership via the strict helper, checks exact CORS origins, bounds prompt/history/context input, and keeps `GEMINI_API_KEY` in server environment variables. Generic tenant/admin roles are denied.
- The endpoint calls the Google Gemini Interactions REST API using `gemini-3.8-flash` by default. The request uses the top-level `system_instruction`, role-typed stateless `user_input`/`model_output` steps, `generation_config.max_output_tokens=4096`, and `store:false`. Selected source/draft contents are untrusted context. The assistant is advisory-only; it cannot edit GitHub files or execute code.
- Frontend now invokes the Edge Function via the existing Supabase client, keeps chat only in component memory, and sends the selected file as bounded context. The feature remains disabled by default with `VITE_AI_STUDIO_ENABLED=false`.
- Updated `.env.example` with server-only `GEMINI_API_KEY`, optional `GEMINI_MODEL`, exact allowed-origin configuration and the disabled-by-default Vite flag. This is documentation only; hosted secrets and build settings were not read or changed.
- Updated source-verification workflow to Deno-type-check the Edge Function and run input-validation and strict platform-root tests. Exact-head source verification `47138841258` and GitHub Pages PR build `47138840971` both passed on `0246b412b850d49b9f23831022bd233b908c75d8`.
- No Supabase Edge Function was deployed and no Production SQL, Auth settings, secrets, RLS, schema, Storage, payments or business/customer data was changed.
- The UI explicitly labels preview and persistence as not connected. The source browser is read-only; editor changes stay in browser memory only. Gemini chat is controlled by a disabled-by-default build flag; no client-side Gemini key, locked legacy endpoint, GitHub write, or project execution is present.
- Added `scripts/verify-ai-studio-workspace.mjs`, `npm run verify:ai-studio-workspace`, and a GitHub Pages build step to assert admin-only mounting and prevent reintroduction of the dead endpoint or fake client generation.
- Exact-head CI passed on the current code head (`0246b412...`): source verification `47138841258`, Pages PR build `47138840971`. Human browser acceptance and live Gemini smoke test remain pending. Do not mark live preview, durable project persistence, authenticated GitHub writes, or AI-applied code changes complete.
- No Production Supabase, Auth, RLS/grants, Storage, Edge, payment, wallet, settlement, or customer/business data was modified.
- Release status: `WORKSPACE_SHELL=IMPLEMENTED / CI PASS`; `LOCAL_EDITOR_DRAFTS=IMPLEMENTED / NOT PERSISTED`; `GEMINI_SOURCE=IMPLEMENTED / NOT DEPLOYED`; `LIVE_PREVIEW=NOT IMPLEMENTED`; `FULL_PRODUCTION=BLOCKED / NOT CERTIFIED`.
- Next exact action: configure the required Supabase secrets and exact production origin, deploy the Edge Function separately, smoke-test real Gemini chat, then build authenticated project persistence/change-sets and an isolated live preview before enabling GitHub writes or code execution.

Last updated: 2026-12-03.

---

## 2026-12-03 — AI Studio sandbox and reviewed change proposals

- Reconciled branch `feat/ai-studio-workspace-shell-20261203` with current `main` commit `8bd5e117c152ec3a39b21cfb69da58010870c215`. Kept main's new Production API source baseline and authorization tests intact. Current feature branch is mergeable/clean and has no behind commits.
- Added `src/lib/aiStudioWorkspaceEngine.ts` and tests. HTML files up to 180,000 characters can be run in a sandboxed iframe with an opaque origin (`sandbox="allow-scripts"` without `allow-same-origin`), strict CSP, no network requests, no remote scripts/resources, no forms/frames/plugins, and no access to the parent page. Only standalone HTML with inline CSS/JS is supported.
- This is not a full app runtime: it does not execute Vite/React/TSX, resolve npm dependencies, start a dev server, or preview the entire application. Keep the UI and TODO explicit about that boundary.
- Added Gemini proposal mode to `supabase/functions/ai-studio-assist`. It validates a single JSON full-file proposal to exactly the path supplied in context, rejects multiple files/path changes/invalid/oversized output, and returns the proposal as non-writable pending approval.
- Added a proposal review panel showing the pre-proposal draft and the proposed result. User acceptance only updates the local browser-memory draft; rejection discards the pending proposal. No GitHub writes or code execution exist.
- Files larger than 16,000 characters are barred from full-file proposal mode so a truncated context cannot replace untransmitted source. Chat mode may receive bounded partial context for explanations.
- Corrected Gemini REST response parsing: output is extracted from text content of `model_output` steps, with `output_text` compatibility fallback. Added response-shape tests.
- Added test command `npm run test:ai-studio-engine` and included AI Studio workspace paths/tests in source-verification triggers and workflow steps.
- Exact-head CI on `0fc27dbece9ee16a5406e934519e729cfaeef1c1` passed:
  - Source verification: https://github.com/MantiqatiX/mantiqatiX/actions/runs/47143602533
  - GitHub Pages PR build: https://github.com/MantiqatiX/mantiqatiX/actions/runs/47143602434
  - Both were run on the same exact commit. The PR Pages deploy job was skipped as expected; this is a build artifact verification, not a live deployment.
- PR #71 remains open as Draft: https://github.com/MantiqatiX/mantiqatiX/pull/71. Do not merge or deploy until review/human acceptance.
- No Supabase production Edge Function, Gemini secret, production configuration, database, Auth, RLS, Storage, payment, wallet, settlement, or customer/business data was modified.
- Outstanding: human browser acceptance; full React/Vite sandbox runtime; syntax-aware editor; multi-file proposals/true Git diff; persistent workspace/chat/versioning; authenticated GitHub writes, review and rollback; production Edge deployment/secrets and real Gemini smoke test; Vercel build/deploy integration.
- Release status: `SOURCE_AND_PAGES_BUILD=PASS`; `HTML_SANDBOX=IMPLEMENTED / RESTRICTED`; `GEMINI_PROPOSALS=IMPLEMENTED / NOT DEPLOYED`; `PERSISTENCE=NOT IMPLEMENTED`; `FULL_PRODUCTION=BLOCKED / NOT CERTIFIED`.

Last updated: 2026-12-03.

---

## 2026-12-03 — Local patch export and final exact-head verification

- Added `buildUnifiedPatch` to `src/lib/aiStudioWorkspaceEngine.ts`; the change-review panel now provides a unified patch download and a complete modified-file download.
- Patch generation uses a bounded LCS line diff with three context lines. It refuses matrices above 4,000,000 cells to protect browser memory; it does not claim to be a GitHub commit or server-side diff.
- Added tests for file headers, added/removed lines, unchanged context, no-op patches, and oversized-diff rejection.
- Added `before` to the proposal snapshot type and enforced stale-draft checking: a Gemini proposal cannot be accepted if the selected file's draft has changed since the proposal was generated.
- Exact-head source verification passed on `a3ea4fe8952337ea36802ff0ab169c92757f5d35`: https://github.com/MantiqatiX/mantiqatiX/actions/runs/47144575938
- Exact-head GitHub Pages PR build passed on the same commit: https://github.com/MantiqatiX/mantiqatiX/actions/runs/47144576406. Deploy was skipped because this run is a PR build.
- PR #71 remains Draft and clean/mergeable; no changes were made to `main` or Production.
- Remaining: human browser acceptance; full React/Vite/npm preview runtime; durable server-side project/chat/version persistence; multi-file change-sets and stronger patch review; authenticated GitHub commits/rollback; production Edge deployment and Gemini secret/config setup; live Gemini test; Vercel integration.
- Status: `LOCAL_PREVIEW_AND_PATCH=IMPLEMENTED / CI PASS`; `GEMINI_PROPOSALS=SOURCE READY / NOT DEPLOYED`; `PROJECT_PERSISTENCE=NOT IMPLEMENTED`; `FULL_REACT_PREVIEW=NOT IMPLEMENTED`; `FULL_PRODUCTION=BLOCKED / NOT CERTIFIED`.

Last updated: 2026-12-03.


## 2026-12-03 — AI Studio execution and production Edge checkpoint

- The workspace now supports a real isolated HTML preview for selected `.html` files and their local drafts. It runs in a fresh opaque-origin iframe with scripts only, restrictive CSP, and no same-origin, network, external scripts, forms, or nested frames. This does not run React/Vite or install packages.
- Local drafts persist per public repository path in this browser's localStorage (maximum 180,000 characters per file). They are browser-local only, not cloud-synced or pushed to GitHub.
- Gemini single-file proposals are parsed and validated server-side, reviewed before/after in the UI, and applied only to the browser-local draft after explicit approval. A baseline check rejects stale proposals when the draft changes after proposal generation.
- Added bounded unified patch generation and download of the patch or edited file. Export is not a GitHub commit or push.
- Deployed the new Supabase Production Edge Function `ai-studio-assist` to project `moyhiluyhjsujhwlyeuu` (`MANTIQATIX FINAL`) as version 1, retaining `verify_jwt=true`. Post-deploy read-back matched all three deployed files byte-for-byte with the branch sources: `index.ts`, `_shared/platform-root.mjs`, and `_shared/request.mjs`.
- The frontend feature flag remains disabled by default. No hosted secret values were read or modified and no live authenticated Gemini smoke test was run. Do not enable `VITE_AI_STUDIO_ENABLED` until secret presence is confirmed and an authenticated platform-root test succeeds.
- Exact-head CI passed on `526766bed3b47ddad0228005108a2154bc0d5797`: source verification `47144888286`; GitHub Pages PR build `47144888283`.
- PR #71 remains open as Draft, targeting `main`; it is not merged or released from the PR workflow.
- No Production SQL, schema, row data, Auth settings, RLS, Storage, payments, wallet, settlement, order, or business/customer records were changed.
- Remaining work: full React/Vite isolated preview, syntax-aware editor, multi-file change proposals and true multi-file review, cloud project/chat persistence, authenticated GitHub commits with rollback, live Gemini smoke test/enablement, and Vercel preview deployment integration.
