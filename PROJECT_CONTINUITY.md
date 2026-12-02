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


## Manty public directory reuse — 2026-12-02

- `PASS — IMPLEMENTED`: Reused Manty's public `public-catalog-directory` read pattern via `src/lib/publicCatalogClient.ts`, enabled only for the isolated DEMO runtime and only using the public Supabase anon client.
- `PASS — READ-ONLY ISOLATION`: public directory businesses/products live in separate AppContext collections; they are not stored in editable business/product arrays, not included in `/api/production-state` autosave, and not routed to old `/api/*` catalog-management calls.
- `PASS — PRIVACY/PRICE FILTERS`: public phone/WhatsApp/address/maps require both `public_contact_enabled` and `public_contact_consent_audit_verified`; products require ACTIVE, `catalog_public.is_available=true`, `show_price=true`, and a current branch/global price.
- `PASS — STOREFRONT GUARDS`: public read-only projections hide owner/admin, ad activation, wallet, booking/payment and sector-management controls. `?store=` links resolve after the public directory fetch by ID/slug/business code.
- `PASS — CI`: GitHub Actions run #56 (`46793578397`) completed successfully: source safety PASS; tests 128/128 PASS; TypeScript PASS; Vite production build PASS.
- `PASS — PREVIEW`: Vercel deployment `dpl_2LfCm1mvz8ZnoFehqjmocLk2YoeC` reached READY at `https://mnti-demo-dqxbl37pd-islamnagy2022-6503.vercel.app`; this is Preview on existing project `mnti-demo` only.
- `BLOCKED — DEMO PUBLICATION`: the single synthetic DEMO business still has `catalog_public_enabled` unset. No publication was done; the public directory correctly returns no activity until an authorized owner/platform administrator approves publication.
- `NOT VERIFIED — BROWSER`: Vercel SSO prevents this agent from performing authorized manual browser checks. Mobile/desktop directory → storefront → cart/WhatsApp tests remain to be completed by an authenticated team session.
- `NOT COMPLETE — FULL API`: this is a public read-only integration only. Auth, merchant/admin writes, product mutation, order status, booking, messages, notifications, telemetry and the other legacy `/api/*` routes remain under issue #15.
- `BUILD WARNINGS`: Vercel Preview is READY but still reports a browser `node:crypto` externalization warning and a 2.6 MB entry chunk (>500 KB). Keep PR #14's lazy-loading/build-splitting track open.
- **Safety:** no Production env vars, aliases/domains, Supabase Production DB/schema/data/Auth/RLS/Storage/Edge Functions, payments, wallets or financial data were modified. No Production deployment was promoted.

## Supabase Auth customer-session slice — 2026-12-02

- `PASS — CUSTOMER AUTH`: customer sign-in now uses `supabase.auth.signInWithPassword` in the isolated DEMO runtime. The app grants only the low-privilege `customer` UI role after reading the caller's own rows under the existing `memberships_select_self` RLS policy and resolving exactly one ACTIVE, unscoped `CUSTOMER` membership for the same Supabase user.
- `PASS — SESSION SAFETY`: the app starts as guest, does not restore or persist a client-selected role in localStorage, synchronizes its in-memory bearer header from the Supabase session, and signs out if the customer membership check fails or is ambiguous.
- `PASS — RECOVERY / REFRESH`: removed the old `/api/auth/recover` and `/api/auth/refresh` UI requests that could show success despite a failed request. Password reset, password update from a recovery session, session refresh and logout now call Supabase Auth directly and report the actual result.
- `BLOCKED — MERCHANT LOGIN`: OWNER/MANAGER/STAFF login remains closed. It must not open the local merchant dashboard until private business/catalog reads and every merchant write use the authenticated catalog Edge Function/RPC/RLS contracts and branch scope is applied. A tenant role is not enough to bypass that release gate.
- `BLOCKED — PLATFORM ADMIN`: admin login remains closed. It must be tied to the independent backend `mnty_can_platform_admin()` registry check; business OWNER/ADMIN membership and local passwords must never grant platform scope.
- `PASS — TESTS / CI`: GitHub Actions run #64 (`46795693649`) passed source-safety verification, 134/134 tests, TypeScript validation and Vite production build.
- `PASS — PREVIEW`: Vercel Preview deployment `dpl_7eBETnnYP4UJZSJuuDrgLbDTFUb1` is READY at `https://mnti-demo-o4cahpyqe-islamnagy2022-6503.vercel.app`, from commit `e034d4bea5a56d91c2607347008ccb8eea1de8a3`. The deployment target is Preview only.
- `NOT VERIFIED — BROWSER`: Vercel team SSO still blocks independent visual/functional browser checks. Auth redirect/email flow and the role-specific UX must be checked in an authorized browser before merge.
- `BUILD WARNINGS`: build still reports the existing browser `node:crypto` externalization warning and a ~2.68 MB JS entry chunk (>500 KB), as well as the Vite `__dirname` native-config warning. Keep the lazy-loading/build-splitting work tracked separately.
- **Safety:** no Supabase schema, Auth users, Auth settings, memberships, RLS policies, DB rows, Production environment variables, Production deployment or aliases were changed. The only database operation was read-only inspection of existing schemas, membership rows/counts, privileges and policies.
- `NOT VERIFIED — AUTH REDIRECT`: the exposed Supabase project connector does not expose the Auth URL-configuration allow-list. The app requests reset links to the current Preview origin, but actual email delivery and redirect acceptance must be confirmed from Supabase Auth settings and an authorized mailbox/browser; no Auth URL settings were changed.

## Auth follow-up — 2026-12-02
- Final customer-membership guard: query only `CUSTOMER`, at most two rows; require exactly one active, unscoped row for the authenticated user. Failed session refresh clears the UI role to Guest.
- CI run #67 (`46796145205`) passed 134/134 tests, source safety, TypeScript and Vite build. Preview `dpl_9Pf3m7vxH8PCP7qmvftjWEuhYzqj` READY: https://mnti-demo-qhpq7ul83-islamnagy2022-6503.vercel.app (Preview only).

## Authenticated private catalog read adapter — 2026-12-02

- PASS — EDGE READ ADAPTER: Added src/lib/catalogAdminRead.ts. In DEMO, a future authenticated subscriber session routes fetchBusinessCatalog through the existing catalog-admin Edge Function with action CATALOG_READ; it verifies a live Supabase session first and never sends this DEMO merchant read through legacy /api/catalog.
- PASS — SERVER AUTHORITY: The Edge Function remains authoritative for JWT verification, active membership, role, CATALOG module permissions, tenant/business scope, branch scope and subscription/freeze controls. The browser does not query private catalog tables directly and holds no service-role credential.
- PASS — CLIENT SCOPE RECHECK: The adapter verifies returned business/tenant identity, selected branch and each item row's tenant/business/branch before mapping products. Branch-specific prices take precedence over global prices; current price rows are associated with the already-scoped catalog item IDs. Options, tracked stock, shared business warehouses and branch stock are mapped into the storefront Product model.
- PASS — FAIL CLOSED: Missing session, missing tenant/business scope, Edge errors, malformed payloads, mismatched rows, and network exceptions return an empty failed result instead of falling back to the old /api/catalog route.
- PASS — CI: GitHub Actions run #75 (46797705389) passed source safety, 140/140 unit tests, TypeScript and Vite production build.
- PASS — PREVIEW: Vercel deployment dpl_1HG1jwQEmaSqEtk9f6sde6SHcA27 is READY at https://mnti-demo-ngbp8yplz-islamnagy2022-6503.vercel.app, from source commit 6bd5b9e060647e80f9787cf560c9d2ce679d479c. Deployment target is Preview only.
- NOT ENABLED — MERCHANT LOGIN: No owner/manager/staff login was enabled. The app's merchant session resolver and canonical private business projection are not yet connected to all dashboard reads and writes. A successful CATALOG_READ adapter alone is not sufficient to open the local merchant dashboard.
- NOT VERIFIED — LIVE AUTH BROWSER: Vercel team SSO still blocks the independent browser check with a real authorized merchant account. The edge function's real CATALOG_READ path and negative branch/business tests still need an authorized session test.
- Safety: No Supabase schema, data, Auth settings, membership rows, RLS policies, Edge Functions, Production environment variables, deployment aliases, payment, wallet or financial data were changed.

 
## Authenticated business projection — 2026-12-02

- PASS — BUSINESS PROJECTION: The DEMO `CATALOG_READ` adapter now maps the Edge Function's authenticated business profile, tenant/business identifiers, provider profile, `bizcatalog` and branch list into a dedicated typed projection. It deliberately does not fabricate unrelated billing, wallet or merchant-dashboard fields to create a full legacy `Business` object.
- PASS — BRANCH VALIDATION: The client rejects missing/mismatched tenant or business IDs, malformed business profiles, malformed/duplicate branch rows and a selected branch absent from the authorized branch list. A valid business with no active branch is represented as metadata-only `BRANCH_REQUIRED`, with no fabricated catalog branch or product rows.
- PASS — APP CONTEXT: `fetchBusinessCatalog` exposes the private business/provider/branch projection alongside products and catalog status for future authorized workspace wiring.
- PASS — CI: GitHub Actions run #80 (46800171347), source commit `060ea7d4890cf3d6beec41c4016d26293bb8100c`, passed source safety, 144/144 unit tests, TypeScript and Vite production build.
- NOT ENABLED — MERCHANT LOGIN: Owner/manager/staff authentication remains deliberately closed. This projection does not complete remaining merchant dashboard reads or writes and is not authorization to enable the workspace.
- NOT VERIFIED — LIVE AUTH BROWSER: Vercel team SSO still blocks an independent real-user browser test. Verify the business projection with an authorized merchant account before any release gate changes.
- SAFETY: No Supabase schema, rows, Auth settings, memberships, RLS, Edge Functions, Production environment variables, aliases, payments, wallets or financial data were changed by this source update.

- PASS — VERCEL PREVIEW: Deployment `dpl_62HtFa9FziKvXZ4RJDSRtwDuQG6B` reached READY at https://mnti-demo-kbuqazxij-islamnagy2022-6503.vercel.app from application source commit `060ea7d4890cf3d6beec41c4016d26293bb8100c`. Target is Preview only; no production alias/promotion was made.
- BUILD WARNINGS REMAIN: The Vercel build passes but retains the existing browser `node:crypto` externalization warning, ~2.63 MB entry bundle (>500 KB), and `vite.config.ts` `__dirname` native-loader warning. Keep these as a separate build-splitting/runtime-hardening workstream.

 
## Merchant membership scope resolver — 2026-12-02

- PASS — STRICT MEMBERSHIP RESOLUTION: Added `findActiveMerchantMembership` for the authenticated Supabase user. It recognizes only the catalog Edge Function's supported read roles and requires exactly one ACTIVE membership scoped to a concrete tenant and business. Branch scope is retained when present.
- PASS — FAIL CLOSED: Rejects wrong-user, inactive, customer/unsupported roles, missing tenant/business, tenant-wide unbound OWNER memberships, blank branch IDs, and multiple active business/branch memberships. It never chooses a workspace implicitly.
- NOT ENABLED — AUTH/UI: This helper is not wired to activate `authSession` or merchant dashboard access. Server-side `catalog-admin` authorization remains authoritative for every private request; platform-root access remains separate.
- PASS — CI: GitHub Actions run #85 (`46800544873`) on source commit `7b8e6d7ee952466f8429068f1fbd4ef2f4c88bd6`: source safety PASS, 150/150 tests PASS, TypeScript PASS, Vite production build PASS.
- NOT VERIFIED — USER SESSION: No real owner/manager/staff account was signed in or granted access. Vercel Preview deployment and authorized browser checks remain separate from these pure resolver tests.
- PASS — PREVIEW: Vercel deployment `dpl_2MMm4c97qELVjxUwLSuwT3j4Nn5e` is READY at https://mnti-demo-azwh8k8qh-islamnagy2022-6503.vercel.app from source commit `7b8e6d7ee952466f8429068f1fbd4ef2f4c88bd6`. Target is Preview only; no Production alias or promotion was made.

 
## Authenticated merchant scope isolation — 2026-12-02

- PASS — NO CROSS-BUSINESS FALLBACK: Added `resolveExactBusinessScope` and changed `AppContext.currentBusiness` so a subscriber session resolves only the exact business ID attached to that session. Missing or duplicate local matches return no business; the first local business is never substituted.
- PASS — ACCESSIBLE LIST: Existing `getAccessibleBusinessesForRole` already returns only the explicitly scoped business for subscribers and an empty list when the session lacks a business ID; the current-business lookup now follows the same fail-closed rule.
- PASS — TESTS / CI: GitHub Actions run #90 (`46800841477`) on source commit `51237b84acc9597af31962cc45a8c0d17dfee750`: source safety PASS, 155/155 tests PASS, TypeScript PASS, Vite production build PASS.
- PASS — VERCEL PREVIEW: Deployment `dpl_4QzM27W6SXnJaG7ab54LVRjMH5GF` reached READY at https://mnti-demo-cvehibutd-islamnagy2022-6503.vercel.app from the same source commit. Target remains Preview only.
- NOT ENABLED — MERCHANT LOGIN: This patch only hardens scope resolution if a subscriber session exists. It does not activate login or authorize any merchant dashboard route or write.
- BUILD WARNINGS: Existing `node:crypto` browser externalization, ~2.63 MB entry JS bundle (>500 KB), and Vite `__dirname` native-config warnings remain.
- SAFETY: No Supabase schema, database rows, Auth settings, memberships, RLS, Edge Functions, Production settings/aliases, payments or wallet records were changed.

 
## Browser build warning cleanup — 2026-12-02

- PASS — NODE CRYPTO REMOVED FROM CLIENT BUNDLE: Replaced the two synchronous SHA-256 calls in `masterProductionDirectiveEngine.ts` with the local browser-compatible `sha256Hex` implementation. The digest remains SHA-256 and the existing synchronous function contracts are preserved.
- PASS — KNOWN-VECTOR TESTS: Added five checks: empty input, `abc`, Arabic UTF-8, multi-block input and the standard quick-brown-fox vector. CI run #93 (`46801199640`) passed 160/160 tests, source safety, TypeScript and Vite build.
- PASS — VITE CONFIG: Replaced `__dirname` in the native ESM Vite config with `import.meta.dirname`. Added `vite.config.ts` to the source-verification workflow path filters so config changes trigger CI. Run #95 (`46801444073`) passed the same 160/160 tests, source safety, TypeScript and Vite build.
- PASS — CURRENT PREVIEW: Vercel deployment `dpl_HjpZVTjvC1mx1CFMgeP8fEoMGNZx` reached READY at https://mnti-demo-ogzeqk0rw-islamnagy2022-6503.vercel.app from source commit `13b9d3f6d9365bc7dd73005a78b2ae833edb0267`. Its build log no longer contains the browser `node:crypto` externalization warning or Vite `__dirname` warning.
- REMAINING BUILD WARNING: The main minified JavaScript output is about 2.63 MB (>500 KB). Keep dynamic route/component splitting in the separate performance track; this update did not suppress the warning or misreport it as fixed.
- SAFETY: No Supabase schema/data/Auth/RLS, payments, wallet, production aliases or production deployment was changed.

 
## DEMO order and public purchase-catalog guards — 2026-12-02

- PASS — CUSTOMER MEMBERSHIP GATE: `demo-order-create` now requires exactly one ACTIVE `CUSTOMER` membership for the authenticated Supabase user in tenant `MNTY-PLATFORM`, with no business or branch assignment. The query is user/tenant/role/status filtered and capped at two rows; ambiguous or mismatched membership returns 403.
- PASS — PUBLICATION CONSENT GATE: DEMO order creation now rejects businesses unless `settings.catalog_public_enabled === true`. Knowing a synthetic business or item ID no longer bypasses the publication switch.
- PASS — ITEM VISIBILITY GATE: Order creation requires an ACTIVE synthetic DEMO catalog item in the exact requested tenant/business/branch and explicit `catalog_public.is_available=true` and `show_price=true`. The database order trigger continues to reserve `demo_stock` atomically under row locks.
- PASS — PUBLIC READ FILTER: `demo-public-catalog` now returns only explicitly available + price-visible synthetic items with a current active branch/global price; missing/expired/future prices are omitted rather than returned as null prices.
- PASS — SOURCE OF TRUTH: Previously live Edge Function source, which was not version-controlled in this repository, is now committed under `supabase/functions/demo-order-create/` and `supabase/functions/demo-public-catalog/`; helper contracts are unit-tested and included in CI. Workflow path filter now runs when `supabase/**` changes.
- PASS — LIVE DEMO DEPLOYMENT: DEMO project `lkijdgqanbqjudiducjt` has `demo-order-create` version 5 ACTIVE with `verify_jwt=true`, and `demo-public-catalog` version 5 ACTIVE with `verify_jwt=false` (public read only). Both deployed successfully from the tracked source. No Production Supabase project was changed.
- PASS — CI: GitHub Actions run #103 (`46802913786`) on source commit `c67ffe506f62366afb206a78450cb71d2af7686b` passed source safety, 167/167 unit tests, TypeScript and Vite production build.
- CURRENT DATA BLOCK: The active DEMO business still has `catalog_public_enabled` unset, and its item has `catalog_public.is_available` and `show_price` unset. No publication or public-contact consent was granted. Customer orders remain deliberately unavailable until an authorized owner explicitly publishes the catalog and marks eligible items available/priced.
- NOT LIVE-TRANSACTION-TESTED: No real order was inserted and no stock was consumed during this update. Endpoint metadata and active Edge versions were verified; a live authenticated order test must wait for authorized catalog publication and a test customer session.
- SAFETY: No database rows, schema, RLS policies, membership rows, Auth users/settings, payments, wallets or Production settings were changed. Only DEMO Edge Function source versions were updated; existing order RPC/stock-trigger contracts were read-only inspected.
