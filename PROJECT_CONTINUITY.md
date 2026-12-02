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


## Frontend loading and offline recovery work — 2026-12-01

- Work branch: `perf/lazy-route-loading-and-frontend-ci-20261201`; Draft PR #14: https://github.com/MantiqatiX/mantiqatiX/pull/14.
- Verified code/CI commit: `8fb8bb7e91e8f05a52cb94403d417249a142cab5`.
- Exact-head GitHub Actions run `46698686930` completed SUCCESS: Bun 1.4.4 setup, frozen lockfile installation, source safety, 117/117 unit tests, TypeScript, and Vite build.
- Fixed `bun.lock` so workspace `esbuild` and root package/platform lock entries match `package.json`'s `^0.28.2`; `bun install --frozen-lockfile` now passes.
- Build parity verified: GitHub Actions and Vercel use Bun 1.4.4 and produce matching chunks: entry `473.97 KB / 132.51 KB gzip`, `UnifiedEnterpriseDashboard` `118.79 KB / 23.07 KB gzip`, `AppContext` `361.87 KB / 88.16 KB gzip`. No >500 KB chunk warning.
- Startup improvements include deferred route/component/modal imports, viewport-triggered governorates map, deferred login/profile/toast modules, and an application error boundary with a recovery action.
- Dashboard subviews now load on demand: merchant analytics, product manager, billing, production controls, commission rules, Supabase backup, QR and image library.
- Service Worker uses the app shell only for navigation fallback; static assets cache under their own URLs and missing uncached assets return explicit 503 rather than HTML. Duplicate large icon preloads were removed.
- Vite config uses `import.meta.dirname`. Browser-safe production view helpers moved to `src/utils/masterProductionViewEngine.ts`; `LiveOperationsAndOrdersModal` no longer imports the Node-only crypto module.
- Latest Vercel Preview: `dpl_5yvkSDd3evmEnyytyWMq3mpTPG5s`, READY from exact commit `8fb8bb7e91e8f05a52cb94403d417249a142cab5`; URL: https://mnti-demo-8okdzqnbl-islamnagy2022-6503.vercel.app.
- Vercel Root Directory is repository root. Existing domains were retained; no Production alias was promoted or changed.
- Preview is protected by Vercel team SSO. Human visual verification remains pending: guest home, login, business profile, catalog, cart/WhatsApp order, governorate map, merchant dashboard, admin views, mobile and desktop.
- Full platform Production status remains `BLOCKED / NOT CERTIFIED`; this frontend work does not complete Supabase Auth, database/Edge/RPC/RLS parity, tenant-scoped API tests, backup/restore or payment verification.
- No Production Supabase schema/data/Auth/RLS/grants/Storage/Edge/payment/wallet/settlement/customer records were changed.


## Vercel source and preview verification — 2026-12-02

- `PASS — GITHUB`: Branch `perf/lazy-route-loading-and-frontend-ci-20261201` exists in the primary repository. Latest observed Preview commit: `62d9e99b4f82821c3ac6f52e2229fc0dad89aada`.
- `PASS — CI`: GitHub Actions workflow run `46699030771` completed `success` for that exact commit.
- `PASS — VERCEL PREVIEW`: Existing project `mnti-demo` produced deployment `dpl_F3VTW6qSdxFCMjZto5UrLA7Xa39w` with state `READY` from the primary repository's work branch. No new Vercel project was created.
- `BLOCKED — ENVIRONMENT SCOPE`: The latest work branch has no branch-scoped Preview environment variables. The Vercel API rejected a Preview-only DEMO variable setup with `Branch ... not found in the connected Git repository`, even though GitHub branch lookup and the Vercel Preview deployment confirm the branch. No environment variables were changed.
- `NOT VERIFIED — RUNTIME`: `src/lib/supabaseClient.ts` requires `VITE_SUPABASE_ANON_KEY` to instantiate the browser client. Since no variables are scoped to this branch, the current Preview cannot yet be treated as a verified Supabase-connected test environment.
- `MIGRATION IN PROGRESS`: Vercel's linked-project context identifies the primary repository as `MantiqatiX/MantiqatiX`; the existing Production deployment is still from the legacy `islamnagy2022-eng/MantiqatiX` repository at commit `dc9bcf05658692f17a65e614d6cc27c883a1e78a`. The new-source Preview has not been promoted to Production.
- `KEEP DRAFT`: PR #14 remains open. Do not merge or promote until the Git connection/branch recognition is reconciled, DEMO-only Preview variables are confirmed, and manual guest/login/catalog/cart-WhatsApp/map/merchant-admin checks pass on mobile and desktop.
- **Safety:** Production aliases, domains, production environment variables, SSO protection, Supabase Production data/Auth/RLS/Storage/Edge Functions, payments and financial records were not changed.

**Next exact action:** In Vercel project `mnti-demo` → Settings → Git, verify/reconnect the primary repository `MantiqatiX/mantiqatiX` so Vercel recognizes the existing work branch; then create only branch-scoped Preview variables for the isolated DEMO Supabase project and redeploy the exact PR head.

## Vercel Preview environment recovery — 2026-12-02

- `PASS — SUPABASE DEMO`: Project `MantiqatiX-DEMO` (`lkijdgqanbqjudiducjt`) is `ACTIVE_HEALTHY`. Supabase returned the active legacy public `anon` key; its JWT payload was checked for `role=anon` and the exact DEMO project ref. No service-role key was used.
- `PASS — VERCEL ENV`: Added four Preview-only project environment variables: `VITE_BASE_PATH=/`, `VITE_SUPABASE_URL=https://lkijdgqanbqjudiducjt.supabase.co`, encrypted `VITE_SUPABASE_ANON_KEY` (public anon key), and `VITE_MANTIQATIX_RUNTIME=demo`. These variables target only Vercel `preview`; they have no `production` target. Because branch-specific creation was rejected by Vercel's Git branch resolver, these are project-wide Preview defaults, not branch-specific overrides. Existing branch-specific Preview variables remain intact.
- `PASS — VERCEL PREVIEW BUILD`: Created Preview deployment `dpl_A9xpB7J1dssWC52QQjGMkVPHdYs2` for `MantiqatiX/mantiqatiX`, branch `perf/lazy-route-loading-and-frontend-ci-20261201`, commit `e229f7d2a48a9d7d5cdda67d08f54023c9ee5f27`. Build reached `READY`; Vercel logs confirm 2,108 modules transformed, Bun 1.4.4, Vite build complete, entry chunk 473.97 KB (132.51 KB gzip), dashboard chunk 118.79 KB (23.07 KB gzip), and AppContext 361.87 KB (88.16 KB gzip).
- `NOT VERIFIED — BROWSER RUNTIME`: The deployment is still behind Vercel SSO. External page inspection returned inaccessible, so guest/login/catalog/cart/WhatsApp/map/merchant-admin workflows have not yet been visually or functionally certified in a browser.
- `KEEP DRAFT`: PR #14 remains open. Do not merge or promote this Preview to Production until authorized manual browser checks pass on mobile and desktop and the Production Supabase contracts/auth/RLS/backend release gates are independently verified.
- **Safety:** Environment-variable creation targeted Preview only. No Production environment variables, aliases, domains, SSO protection, Production Supabase database/schema/data/Auth/RLS/Storage/Edge Functions, payment, wallet or settlement data were changed.

**Next exact action:** Have a team-authorized browser session open the new Preview URL and complete guest home, login, business profile, public catalog, cart/WhatsApp order, governorate map, merchant dashboard and admin workflows on mobile and desktop. Keep Production unchanged pending those checks.

## Preview API/runtime architecture gap — 2026-12-02

- `PASS — SOURCE INVENTORY`: `src/context/AppContext.tsx` references multiple `/api/*` endpoints for login/logout, businesses, products/catalog, orders, subscribers, wallets, ads, contact/messages, subscriptions, bookings, campaigns, settings, and production state.
- `PASS — SOURCE INVENTORY`: root `server.ts` contains 136 Express route declarations, uses the local `.data/production-live-db.json`/seed-data runtime, starts itself via `startServer()`, and does not export a Vercel function handler.
- `PASS — DEPLOYMENT CONFIG INVENTORY`: the current branch has no root `vercel.json`, `api/index.ts`, `api/server.ts`, `api/[...path].ts`, or `api/[[...path]].ts` entrypoints.
- `PASS — VERCEL BUILD EVIDENCE`: the current Preview build runs `bun run build` → `vite build`, transforms 2,108 modules and emits `dist/*` assets. It does not show an Express server or API function deployment.
- `BLOCKED — API RUNTIME`: the browser UI references `/api/*` but the current Vercel Vite build does not deploy the root Express server as a handler. Therefore backend-dependent flows such as authenticated login, catalog writes and order state must be treated as unavailable/unverified in this Preview unless a separate API runtime is connected.
- `SAFETY BOUNDARY`: `server.ts` deliberately throws `R7_LOCAL_JSON_RUNTIME_NOT_APPROVED` under `NODE_ENV=production`. Do not expose or re-enable this local JSON/seed runtime as a Vercel Production backend. Rebuild supported routes on existing Supabase Edge Function/RPC/RLS contracts with verified Auth/membership and tenant/business/branch scoping.
- Created GitHub issue #15: https://github.com/MantiqatiX/mantiqatiX/issues/15 — P0 implementation plan and acceptance criteria for connecting Vercel Preview UI to approved Supabase runtime contracts.
- `NOT VERIFIED — BROWSER`: external page inspection could not reach the SSO-protected Preview. Vercel runtime log query returned no matching warning/error records; this is not evidence that browser flows passed.
- `FULL PRODUCTION=BLOCKED / NOT CERTIFIED`; PR #14 remains Draft. Production deployment, aliases, production environment, Production Supabase DB/Auth/RLS/Storage/Edge/payment/financial data remain unchanged.

**Next exact action:** implement the P0 plan in issue #15, starting with a read-only public catalog adapter over `public-catalog`, then Supabase Auth/membership and order-create/status. Add role/tenant negative tests before enabling any write operation in Preview.

## Supabase DEMO public-data readiness — 2026-12-02

- `PASS — EDGE CONTRACT INVENTORY`: DEMO project `lkijdgqanbqjudiducjt` has active `public-catalog` v3, `public-catalog-directory` v3, `catalog-admin` v2, `demo-catalog-write` v6, `demo-order-create` v4, and `demo-order-status-update` v4.
- `PASS — CORS SOURCE CHECK`: the public read functions share an origin helper that allows the current `mnti-demo-<deployment>-islamnagy2022-6503.vercel.app` hostname format. No CORS rule was edited.
- `PASS — DEMO ISOLATION`: read-only SQL confirms a single active tenant `MNTY-PLATFORM`, explicitly tagged `DEMO`, `payments_enabled=false`, `synthetic_data_only=true`, with one active Demo business and branch.
- `BLOCKED — PUBLIC CATALOG CONSENT`: that business has `catalog_public_enabled` unset/null, and its metadata does not mark it as an official platform showcase. `public-catalog-directory` only includes businesses with explicit catalog-public enablement or an official-showcase marker; therefore it excludes the current Demo business.
- `BLOCKED — DETAIL ENDPOINT`: `demo-public-catalog` explicitly returns `CATALOG_NOT_PUBLISHED` while `catalog_public_enabled !== true`. The Demo database contains one active catalog item and one active price, but these records are not public merely because they exist.
- `NOT VERIFIED`: no authenticated owner/admin publication action was taken and no browser catalog read was attempted. No user records or environment data were modified.
- Linked follow-up evidence to GitHub issue #15: https://github.com/MantiqatiX/mantiqatiX/issues/15.

**Next exact action:** an authorized Demo business owner/admin must review the synthetic activity, branch, privacy/contact consent and sample item, then explicitly publish the catalog using the approved Demo `catalog-admin` workflow. Only after that gate should the frontend public directory/catalog adapter be wired and tested. Do not bypass publication consent or alter Production.