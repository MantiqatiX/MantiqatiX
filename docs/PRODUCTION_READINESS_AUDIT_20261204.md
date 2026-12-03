# MantiqatiX — Production Readiness Audit (2026-12-04)

**Repository:** `MantiqatiX/mantiqatiX`  
**Production Supabase:** `moyhiluyhjsujhwlyeuu` (MANTIQATIX FINAL), ACTIVE_HEALTHY  
**Production frontend:** GitHub Pages, `https://mantiqatix.github.io/mantiqatiX/`  
**Audit mode:** read-only against Production Supabase and GitHub; source changes are recorded separately in PRs.

## Executive decision

**The public directory is live and passes its current smoke checks. The full MantiqatiX multi-role application is not yet production-complete.** The current Pages artifact is the public directory entry point plus a lazy-loaded owner catalog portal; it is not the full legacy `src/App.tsx` application. The full app's Express `/api/*` backend is not hosted by GitHub Pages, and the existing AppContext still contains legacy API and localStorage-backed state.

Do not mark P0–P6 complete or enable all dashboards, payments, HR, and financial operations until the gates below pass.

## 1. Verified live production state

### Public site and directory

Latest main Pages run inspected: `47216241521`.

- GitHub Pages canonical shell: HTTP 200.
- Public directory Edge Function preflight: HTTP 200.
- Public directory GET: HTTP 200.
- Published businesses: 10.
- Public products/services: 47.
- Public prices: 12.
- Public contact consent: 0 of 10 businesses.

**Privacy decision:** keep phone, WhatsApp, address, branch coordinates and other direct contact details hidden until the corresponding consent is recorded. The current zero-consent state is not a publication failure.

Production Edge Function versions observed:
- `public-catalog-directory`: v26, ACTIVE, `verify_jwt=false`.
- `api`: v20, ACTIVE, `verify_jwt=false` (Bearer validation is handled in source).
- `catalog-admin`: v34, ACTIVE.
- `paymob-webhook`: v11, ACTIVE, `verify_jwt=false` (HMAC validation is handled in source).
- `business-branch-admin`: v7, ACTIVE.
- `order-create`: v12, ACTIVE.
- `payment-intent`: v10, ACTIVE.

### Production database and migration history

- Supabase project is ACTIVE_HEALTHY on Postgres 17.6.
- Read-only migration ledger query returned **328 Production migrations**.
- Repository currently tracks only four SQL migration files; they do not represent the complete Production migration history.
- No staging/preview Supabase branch currently exists; only the `main` branch is listed.
- Creating a Supabase branch has an estimated recurring cost of **$0.01344/hour**. No branch was created because this incurs cost and requires approval.
- Do not reset, replay, or apply a new Production migration from the current repository snapshot.

### Supabase Security Advisor

Read-only warning snapshot:
- 1 anon-executable SECURITY DEFINER function: `get_mnty_targeted_advertisements`. Its current definition is read-only, uses an empty `search_path`, and serves the public approved-ad feed; treat as an intentionally public endpoint but retain it in review.
- 69 authenticated-executable SECURITY DEFINER functions. This count is not proof of 69 vulnerabilities; each function requires review of actor binding, role/scope checks, function owner, `search_path`, and ACL.
- 92 anonymous-policy findings. The sample includes explicit-deny and public-read policies; this count is not proof of 92 exposed tables.
- Leaked Password Protection is disabled.

The Supabase organization plan is **Free**. Official Supabase documentation says leaked-password protection is available on Pro and above. This cannot be enabled on the current plan through the available connector. Free-plan fallback settings (minimum password length and character requirements) still need a dashboard review by an authorized project owner.

Official reference: https://supabase.com/docs/guides/auth/password-security

## 2. P0 security work

### MantiGO platform-global authorization

PR #129 was merged as source-only proposal material. It adds:
- registry-only platform-admin guards for four platform-global MantiGO operations;
- an ACTIVE + VERIFIED + AVAILABLE captain gate for the open-ride feed;
- empty `search_path` hardening proposals and static tests.

**Not applied to Production.** The live four global functions still require the reviewed SQL change, exact ACL readback and positive/negative staging tests. A merged proposal is not a Production authorization fix.

### Paymob MantiGO callback

Production `paymob-webhook` remains v11.

Read-only schema inspection confirmed:
- `payment_provider_events.payment_intent_id` references `payment_intents(id)`;
- `mantigo_financial_ledger.id` is a separate text identifier;
- `payment_provider_events` is unique on `(provider, external_event_id)`.

The candidate now lives in current-main PR #146 (Draft). It provides a proposal-only atomic RPC path that sets `payment_intent_id=NULL`, locks the ledger row, validates amount/currency/provider binding, and commits the event and ledger transition in one transaction. The callback JSON is size-bounded and redacted before event persistence; cross-intent replay is rejected and final payment states are not downgraded. Only successful standalone payments are settled from this callback. Auth/Capture (including partial captures) returns `PAYMENT_CAPTURE_REQUIRES_RECONCILIATION` because the callback does not independently prove the full captured amount. Exact-head Source Verification run `47221075650` passed; Pages build run `47221075477` passed and the deploy job was skipped for the PR. Production `paymob-webhook` v11 and Production SQL remain unchanged. A disposable PostgreSQL concurrency/failure-injection run, live Paymob Test Mode E2E, and independent capture-amount inquiry are outstanding.

### SMM first-admin bootstrap lifecycle

The read-only audit documents the conditional last-admin deletion/first-signup auto-promotion risk. Current-main PR #148 (Draft) adds a private permanent latch proposal, fail-closed trigger function and static regression tests. Exact-head Source Verification run `47221201466` passed; Pages build run `47221201582` passed and the deploy job was skipped for the PR. The original bootstrap/table migration source remains missing, and disposable PostgreSQL last-admin deletion/concurrent-signup tests are still outstanding. No Production/DEMO Auth user, SMM row, SQL, trigger, grant, RLS policy or secret was changed.

### Auth leaked-password protection

The finding is confirmed, but the feature is plan-gated on Free. Do not claim this is fixed. The project owner must either upgrade to Pro and enable it in Authentication → Sign In / Providers → Email, or explicitly accept the Free-plan limitation and set stronger minimum length/character requirements.

## 3. P1 application integration gap

Current source measurements from `main`:
- `src/context/AppContext.tsx`: 66 `fetch()` call sites, 22 `localStorage.getItem()` calls and 23 `localStorage.setItem()` calls.
- `server.ts`: 136 Express route declarations.
- Production Supabase `api` Edge Function: 9 explicit route patterns covering health, brand, identity, catalog, orders, payment intents and cash confirmation.

GitHub Pages does not host the Express `server.ts` runtime. The current Pages workflow builds `src/public-pages.tsx`, which mounts `PublicDirectoryLanding`; it does not mount the full `src/main.tsx` / `src/App.tsx` application.

Vercel discovery found no project linked to `MantiqatiX/mantiqatiX`. The available Vercel project `mnti-demo` is linked to the separate repository `MantiqatiX/Manty`; it is not evidence that this repository's full app is deployed.

Therefore:
1. Do not point the legacy AppContext at the current Edge API until every operation has a server-side contract and actor/scope test.
2. Replace production business/order/catalog seed and localStorage authority with Supabase-backed reads and writes.
3. Bind every operation to the authenticated user and verified business/branch scope on the server.
4. Deploy the full role-based app only after a correct production hosting project, environment variables, domain, auth redirect allowlist, smoke tests and rollback path are approved.

### Current Pages feature gates

- `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false`; employee/HR UI is deliberately disabled pending owner/confirmed-employee E2E.
- Public directory contact fields remain hidden because no business has recorded public-contact consent.
- The owner catalog portal is available through the public directory shell; this is not equivalent to the complete merchant dashboard.

## 4. P1 API migration inventory

The current-main route-by-route inventory is recorded in [Frontend API Migration Matrix 2026-12-04](FRONTEND_API_MIGRATION_MATRIX_20261204.md). It confirms that the closed PR #21 containment candidate is not merged; current main still has 66 AppContext fetch calls, 47 route templates and the seven legacy full-state/order/wallet/status paths. Do not describe the candidate's 54/40 fail-closed state as current production code.

## 5. Required next order

1. Review PR #146 and run its atomic Paymob/MantiGO proposal on isolated PostgreSQL/Supabase staging. Keep it Draft until failure/concurrency/idempotency tests and live Paymob Test Mode checks pass.
2. Reconcile the 328-entry Production migration ledger with source-controlled history before generating any migration.
3. Complete P0 MantiGO authorization staging tests and apply only after explicit Production release approval.
4. Review PR #148, recover the original SMM bootstrap/table source, and verify last-admin deletion, subsequent-signup denial and concurrent Auth INSERT behavior on isolated staging.
5. Review Auth password settings with the project owner; Free-plan leaked-password protection remains unavailable.
6. Build the current-main P1 API migration matrix and migrate critical customer/merchant operations one flow at a time.
7. Establish the correct production hosting target for the full app; do not reuse the unrelated `mnti-demo` Vercel project.
8. Complete P3 profile, membership, employee and role-isolation E2E gates.
9. Complete P4/P5 operational and financial tests, including Paymob sandbox, reconciliation and rollback.
10. Complete Android build/signing, accessibility, performance, backup/restore and final P6 release acceptance.

## 6. Explicit non-claims

- Public Pages deployment passing does not certify the full application.
- A Security Advisor count does not equal confirmed vulnerabilities.
- A merged SQL proposal does not mean the migration was applied.
- A successful Edge Function deployment does not prove a real Paymob transaction or settlement.
- LocalStorage or browser state is not an authorization source.
- No Production data, Auth settings, SQL, RLS, grants, Edge Function, payment, wallet, order, or user record was changed in this audit.


## P6 live release recheck — 2026-12-04

### GitHub Pages deployment
- Current main after the Pages deployment-verification fix: `c0e88d851d88997499d632e14822090f17382aef`.
- Main Pages run `47222298499` completed successfully: build, TypeScript, Pages deploy, canonical URL smoke checks, and deployed JavaScript/CSS asset verification all passed.
- PR #153 (deploy-job checkout + workflow safety guard) was merged. The earlier main run `47221239384` had passed build/deploy but failed before asset verification because the deploy job had no checkout; the merged fix closes that workflow defect.
- Public directory browser acceptance is still a separate gate. Current-main Draft PR #150 adds local-preview and post-deploy Playwright/axe checks. Its first run failed because the source-verification job pointed Playwright at the production URL instead of the local preview; the branch was updated to use the local preview URL, the CORS-allowlisted origin `127.0.0.1:5173`, and a strict `GITHUB_PAGES` preview. It also requires no serious/critical axe violations, measured LCP, and CLS < 0.1. These latest branch commits do not yet have exact-head CI evidence; PR #150 also needs reconciliation with the current main commit.
- Result: Pages deployment and asset delivery are now verified; full browser boot/API/accessibility/mobile/performance acceptance is **not yet verified**.

### Migration source parity
- Production Supabase still reports 328 applied migration-ledger entries and 138 public tables.
- The repository contains only four tracked SQL migration files. The purported master baseline `20261110_mantiqatix_master_production_schema.sql` contains only 7 `CREATE TABLE` statements, 7 policies, zero function definitions, and zero triggers. It is therefore not a complete replayable schema baseline for the current Production database.
- Do not reset/replay Production or treat this four-file directory as a complete restore source. A reconciled schema/migration export and isolated restore drill remain required.

### P0 financial and provider state
- Current-main Draft PR #149 now fails closed for pending settlement creation with HTTP 503 until an actor/tenant/business/beneficiary-scoped SQL contract exists. Its exact-head source verification and Pages build passed. Production `settlement-financial-atomic` v5 remains active and still posts `SETTLED` transactions from client-supplied amount/beneficiary fields after only tenant-level finance membership; no Production function was changed.
- Current-main Draft PR #146 passed source verification and Pages build for Paymob/MantiGO callback disposition and atomicity. The live Paymob webhook v11 HMAC-SHA512 check is correct. The live MantiGO event insert still attempts to use a MantiGO ledger ID in `payment_provider_events.payment_intent_id`, whose FK points to `payment_intents(id)`; the candidate correctly uses NULL for this relation and stores ledger correlation separately. The proposal remains source-only; staging concurrency/failure injection and Paymob Test Mode are outstanding.
- Current-main Draft PR #148 passed source verification and Pages build for a permanent private SMM bootstrap-consumed latch. Production still has one SMM admin row and an Auth-user cascade FK; deleting the last Auth user can empty the registry and re-open first-signup bootstrap. No Production migration or Auth action was performed.
- PR #149, #146 and #148 are source candidates only; no SQL migration, GRANT, RLS/Auth change, Edge Function deployment, payment, settlement, or SMM mutation occurred.

### P6 backup and source parity
- PR #140's Node test fix for `import.meta.env?.BASE_URL` is branch-only and awaits exact-head CI. No Supabase Production PITR/restore drill has been run; only the `main` Supabase branch exists.
- Source-parity PR #156 is still failing Deno typecheck at `facebook-page-import/index.ts` (TS2345) and is not merge-ready. The 45 active Production Edge Function source inventory is not yet fully reconciled to a passing source tree.

### Updated P6 gate decision
| Gate | Result |
|---|---|
| Main Build / TypeScript | PASS |
| Pages Deployment / JS+CSS asset verification | PASS |
| Local browser E2E | NOT VERIFIED on latest exact head |
| Deployed browser E2E | NOT VERIFIED |
| Accessibility axe (serious/critical) | NOT VERIFIED |
| Mobile viewport | NOT VERIFIED |
| LCP / CLS | NOT VERIFIED |
| Supabase backup / restore | NOT VERIFIED |
| Full source/migration parity | BLOCKED |

**P6 decision: BLOCKED.** The public Pages build is deployed and its assets verified, but full browser acceptance, accessibility, mobile, performance and database backup/restore remain open. P0 financial settlement authorization and SMM bootstrap lifecycle remain release blockers. No Production changes were made during this recheck.
