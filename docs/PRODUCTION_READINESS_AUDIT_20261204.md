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

Latest main Pages run inspected: `47220190250`.

- GitHub Pages canonical shell: HTTP 200.
- Public directory Edge Function preflight: HTTP 200.
- Public directory GET: HTTP 200.
- Published businesses: 10.
- Public products/services: 47.
- Public prices: 12.
- Public contact consent: 0 of 10 businesses.
- Branch detail smoke: PASS; foreign-branch access: REJECTED.
- Owner branch GPS editor is enabled behind `VITE_BRANCH_LOCATION_EDIT_ENABLED=true`; employee management remains disabled.

**Privacy decision:** keep phone, WhatsApp, address, branch coordinates and other direct contact details hidden until the corresponding consent is recorded. The current zero-consent state is not a publication failure.

Production Edge Function versions observed:
- `public-catalog-directory`: v26, ACTIVE, `verify_jwt=false`.
- `api`: v20, ACTIVE, `verify_jwt=false` (Bearer validation is handled in source).
- `catalog-admin`: v34, ACTIVE.
- `paymob-webhook`: v11, ACTIVE, `verify_jwt=false` (HMAC validation is handled in source).
- `business-branch-admin`: v8, ACTIVE, `verify_jwt=true`.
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

The registry helper migrations `20261203195838` and `20261203195847` are applied in Production; read-only readback confirms `mnty_is_registered_platform_admin()` and `mnty_can_platform_admin()` are registry-only, use an empty `search_path`, and are not executable by `anon`/`PUBLIC`. PR #129's separate caller-guard proposal for four platform-global MantiGO functions and the open-ride captain gate is **not applied**. Those functions still require the reviewed SQL change, exact ACL readback and positive/negative staging tests. A merged proposal is not a Production authorization fix.

### Paymob MantiGO callback

Production `paymob-webhook` remains v11.

Read-only schema inspection confirmed:
- `payment_provider_events.payment_intent_id` references `payment_intents(id)`;
- `mantigo_financial_ledger.id` is a separate text identifier;
- `payment_provider_events` is unique on `(provider, external_event_id)`.

The current MantiGO callback candidate had been inserting a MantiGO ledger ID into the payment-intent foreign key and writing the event before the ledger transition. PR #128 now contains a proposal-only atomic RPC path that sets `payment_intent_id=NULL`, locks the ledger row, validates amount/currency/provider binding, and commits the event and ledger transition in one transaction. PR #128 was closed as superseded by current-main PR #135, which remains Draft pending exact-head CI and staging verification. No Production webhook or SQL was changed.

### SMM first-admin bootstrap lifecycle

The existing P0 audit documents the conditional last-admin deletion/first-signup auto-promotion risk and a private one-time bootstrap latch candidate. Do not test this by deleting a real Production Auth user. Verify the latch in an isolated environment.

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

- `VITE_BRANCH_LOCATION_EDIT_ENABLED=true`; the owner branch GPS editor is available after v8 deployment; public coordinates remain consent-gated.
- `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false`; employee/HR UI is deliberately disabled pending owner/confirmed-employee E2E.
- Public directory contact fields remain hidden because no business has recorded public-contact consent.
- The owner catalog portal is available through the public directory shell; this is not equivalent to the complete merchant dashboard.

## 4. P1 API migration inventory

The current-main route-by-route inventory is recorded in [Frontend API Migration Matrix 2026-12-04](FRONTEND_API_MIGRATION_MATRIX_20261204.md). It confirms that the closed PR #21 containment candidate is not merged; current main still has 66 AppContext fetch calls, 47 route templates and the seven legacy full-state/order/wallet/status paths. Do not describe the candidate's 54/40 fail-closed state as current production code.

## 5. Required next order

1. Finish exact-head CI for PR #128 and review its SQL proposal. Keep it Draft until a staging branch exists and the RPC passes failure/concurrency/idempotency tests.
2. Reconcile the 328-entry Production migration ledger with source-controlled history before generating any migration.
3. Complete P0 MantiGO authorization staging tests and apply only after explicit Production release approval.
4. Resolve the SMM bootstrap latch in an isolated environment.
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
