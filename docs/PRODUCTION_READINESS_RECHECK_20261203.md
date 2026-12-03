# MantiqatiX production recheck — 2026-12-03 (supersedes stale snapshots)

**Repository:** `MantiqatiX/mantiqatiX`  
**Source branch:** `main`  
**Production Supabase:** `MANTIQATIX FINAL` / `moyhiluyhjsujhwlyeuu`  
**Recheck date:** 2026-12-03  
**Method:** read-only inspection of GitHub source, GitHub Actions, deployed Supabase Edge Function read-backs, catalog metadata, PostgreSQL catalogs, RLS policies and migration history. This report does not claim a penetration test or full production certification.

## 1. Current source and deployment facts

- Production source repository is `MantiqatiX/mantiqatiX`; the earlier `islamnagy2022-eng/MantiqatiX` address redirects and should no longer be used as the canonical remote.
- GitHub Pages is a static frontend deployment at https://mantiqatix.github.io/mantiqatiX/.
- The active Supabase `api` Edge Function is **version 20**, `verify_jwt=false`, and independently checks a Bearer token with Supabase Auth `getUser(token)` before protected routes.
- Live `api` version 20 `index.ts` and `authorization.mjs` were read back and compared byte-for-byte with `main`; both matched.
- PR #76, which adds business/branch scope to order creation and validates the requested branch, is merged.
- The active `catalog-admin` function is version 34. It independently validates the Bearer token with Auth `getUser(token)`. Its deployed source contains small non-security differences from `main` in the generated default-image/asset area; do not claim byte-for-byte parity for this function.
- The production platform-admin registry migrations are present in remote migration history as versions `20261203195838` and `20261203195847`. Live `mnty_is_registered_platform_admin()` checks `auth.uid()` against `private.platform_admins`, and `mnty_can_platform_admin()` delegates to that boolean registry function. Neither relies on tenant OWNER/ADMIN labels or client metadata.
- The previously reported state "API v19 / registry guard missing / PR #76 open" is stale and superseded by this read-back.

## 2. Live database size and migration reconciliation

| Measure | Live observation |
|---|---:|
| Base tables in `public` | 138 |
| Tables with RLS enabled | 138 |
| Tables with FORCE RLS | 113 |
| Tables without FORCE RLS | 25 |
| Remote migration-history rows | 328 |
| SQL files in repository `supabase/migrations/` | 4 |

RLS being enabled is not by itself proof of correct isolation; policies, grants, functions and service-role application checks still require review. The four local migration files are not a reconstruction of the 328 remote migration-history entries. **Do not reset Production, run `migration repair`, or push migrations until the remote history has been recovered and reconciled.**

## 3. Public and browser-role policy check

The read-only policy scan found:

- 13 permissive public/anon SELECT policies, limited to published/active directory, marketing, digital-page, legal, brand and geographic content.
- 0 permissive INSERT/UPDATE/DELETE/ALL policies for `anon` or `PUBLIC`.
- 6 restrictive public/anon write-deny policies with false predicates.
- 10 RLS-enabled tables with no policies; the checked browser roles also had no table SELECT/INSERT grants on those tables.

This does not establish that every public read is free of privacy risk; each published view still needs field-level review. It does mean the Security Advisor's anonymous-policy warning must not be summarized as "all tables are public writable" or "the database is exposed."

## 4. Security Advisor and function findings

- No critical Security Advisor issue was returned in the latest scan.
- 69 public-schema SECURITY DEFINER functions were executable by `authenticated`; one was executable by `anon`.
- The anonymous function is the public targeted-ad delivery RPC. Its public read purpose and active/approved filtering should be maintained and reviewed; it is not evidence of broad database write access.
- Leaked-password protection in Supabase Auth was reported disabled. This is a remaining Auth hardening setting and has **not** been enabled in this recheck.
- SECURITY DEFINER warning counts are inventory signals, not proof every listed function is vulnerable. Review each function's actor binding, resource scope, safe search_path, ownership and grants.

### Confirmed remaining P0 proposal: MantiGO platform-global RPC scope

Read-back of live function bodies identified four global MantiGO operations that authorized users based on broad active tenant membership role labels rather than the private platform-admin registry:

1. `get_mantigo_admin_dashboard_backend`
2. `get_mantigo_admin_financial_report_backend`
3. `expire_stale_mantigo_rides_backend`
4. `settle_mantigo_captain_backend`

Because these functions read or mutate platform-wide rides and financial records, a tenant administrator should not inherit platform-root access merely from a business role. A fifth function, `list_open_mantigo_rides_backend`, binds the supplied user ID to `auth.uid()` but does not require the caller to be an ACTIVE, VERIFIED and AVAILABLE captain before returning open ride and location details.

A reviewed SQL proposal and static contract test are under `supabase/proposals/` in PR #118. They are deliberately outside `supabase/migrations/` and **have not been applied to Production**. Runtime positive/negative authorization testing on isolated staging is still required.

## 5. Remaining application/runtime boundary

- GitHub Pages hosts static assets; it does not run the legacy Express `server.ts` `/api/*` routes.
- The repository's legacy local JSON/seed runtime is explicitly blocked when `NODE_ENV=production`.
- Some legacy business, catalog and order state in `AppContext` remains seed/localStorage-backed or coupled to legacy API routes. This is not an acceptable authoritative production persistence layer on static hosting.
- Supabase Auth identity and active membership selection are available in the frontend, but workspace selection is UI/session context only; server-side resource authorization remains authoritative.
- The full Super Admin operational dashboard remains gated until all its production data and mutation contracts are Supabase-authoritative.
- AI Studio workspace code is in the source repository, but the production frontend feature gate and Gemini integration must be verified before representing the workspace as active.
- Android/PWA and business/finance modules still require full-device and end-to-end verification.

## 6. Release gates

1. Reconstruct and reconcile remote migration history before any further Production DDL.
2. Run PR #118 static tests and Deno/TypeScript CI; then convert its proposal to a CLI-generated migration, test in isolated staging and run positive/negative user-role scenarios.
3. Resolve the Auth leaked-password-protection setting.
4. Finish API coverage for every selected membership, tenant, business and branch scope, including read, write, payment and cash-confirmation paths.
5. Remove seed/localStorage as authority for production business, products, orders, inventory and financial records.
6. Verify Super Admin, Merchant, Customer and Employee paths with real Auth accounts.
7. Run desktop/mobile browser E2E, accessibility, performance, backup/restore and disaster-recovery drills.
8. Release only after the exact tested commit is merged, deployed and checked on the canonical public URL.

## 7. Change boundary

No production business/order/ride/payment/wallet/customer data was changed by this recheck. No production SQL, RLS policy, GRANT, Auth setting, Edge Function, secret or production deployment was changed as part of preparing PR #118.

## 5A. Frontend-to-backend contract gap (verified in current `main`)

A source-level route inventory was performed against `src/context/AppContext.tsx` and the production Edge Function `supabase/functions/api/index.ts`:

- `AppContext.tsx` contains **61** calls to legacy root-relative `/api/*` endpoints.
- The same provider has **22** `localStorage.getItem` and **23** `localStorage.setItem` call sites for application state/session/configuration. Local storage is suitable for non-authoritative UI preferences and drafts, not production orders, subscriptions, finance or tenant memberships.
- The deployed production Edge Function API currently exposes a versioned contract under `/api/v1/*` (health, brand, current user, catalog, orders, payment intents). That is not a drop-in implementation of the 61 legacy `/api/*` route calls.
- GitHub Pages serves static frontend files and does not run the legacy Express server. The legacy `server.ts` explicitly throws `R7_LOCAL_JSON_RUNTIME_NOT_APPROVED` when production mode is selected because its data store and routes are still based on local JSON/seed state.

Therefore the frontend can build and the static page can deploy while many mutation methods in the legacy provider remain non-persistent or return 404 on the static host. A successful static deployment must not be represented as proof that catalog, orders, subscriptions, wallets, ads, messages or financial mutations work in production.

### Required migration sequence

1. Build a complete method-to-contract map for the 61 legacy calls. Classify each call as: already covered by an active Supabase RPC/Edge Function, requires a new Supabase contract, development-only, or UI-local only.
2. Migrate authentication and profiles first, with server-side Auth identity and selected ACTIVE membership context.
3. Migrate public directory/catalog reads to published, verified, active-only views and the deployed versioned API; retain the global Egypt search default and location as ranking, not mandatory filter.
4. Migrate business, products, branches and catalog mutations to the scoped `catalog-admin` and `business-branch-admin` functions, verifying tenant/business/branch scope in every route.
5. Migrate orders, payment intents and payment confirmation to the live `api` versioned contract and RPCs; never trust client totals, commissions, payment state or caller-supplied roles.
6. Move subscriptions, wallets, accounting, commissions and settlements to separate idempotent financial RPCs and webhook handlers with audit trail; do not preserve client-side localStorage as a financial ledger.
7. Move ads, contact, messaging, notifications, booking and campaign flows only after their data contract and privacy/consent rules are defined.
8. Keep only display preferences, temporary UI state and deliberately bounded drafts in browser storage; implement an explicit offline queue only for operations with safe idempotency and conflict rules.
9. Add browser E2E coverage that proves persistence after reload and cross-account/tenant/branch isolation against the real staging Supabase project.

This is a major P1/P2 integration workstream. It is not included in PR #118, which is limited to MantiGO global authorization hardening.

## 5B. DEMO project cross-check (read-only)

The separate `MantiqatiX-DEMO` Supabase project (`lkijdgqanbqjudiducjt`) is ACTIVE_HEALTHY and has its own 17-row migration history. Read-only function inspection shows that its versions of the four global MantiGO RPCs already call `mnty_can_platform_admin()`, pin an empty `search_path`, and deny `anon` execution. Its `list_open_mantigo_rides_backend` also checks caller identity plus ACTIVE + VERIFIED + AVAILABLE captain status. This confirms the proposed authorization pattern is already used in the separate demo database.

The DEMO project is **not Production** and was not modified or used as the authoritative source for Production schema. Its function/table definitions and migration history are separate; the production patch still must be generated from Production read-back, reconciled against the 328-row Production migration history, and tested with explicit staging identities. Do not copy all Demo SQL wholesale into Production.

## 5C. Stale schema mapping in the browser client

`src/lib/supabaseClient.ts` still exports `SUPABASE_PRODUCTION_SCHEMA_MAPPING` with an 11-table legacy contract (including `products`, `wallets`, `live_orders`, `subscribers` and `customer_accounts`). The live Production schema contains 138 public tables and uses current names such as `catalog_items`, `catalog_item_prices`, `orders`, `wallet_accounts`, `user_memberships`, `tenants` and `branches`. The old constant is documentation/metadata, not a database migration or live schema source; do not use it to generate API contracts or permission logic. Replace it only after generating current types from the live schema and identifying any code consumers.

## 5D. Four remaining SECURITY DEFINER search_path hardening candidates

A fresh Production read-back confirmed four more registry-authorized SECURITY DEFINER functions have non-empty function search paths:

| Function | Current search_path | anon EXECUTE | authenticated EXECUTE | service_role EXECUTE |
|---|---|---:|---:|---:|
| `admin_create_global_ad` | `public, pg_temp` | false | true | false |
| `fulfill_digital_page_publish` | `public, pg_temp` | false | true | false |
| `review_mantigo_captain_application` | `public` | false | true | false |
| `set_mantigo_financial_config_backend` | `public` | false | true | false |

All four already check `public.mnty_can_platform_admin()`; the registry guard is not the missing control. A minimal read-back proposal under `supabase/proposals/SECURITY_DEFINER_SEARCH_PATH_HARDENING.sql` retains each live function body and changes only its function-level `search_path` to the empty path. It preserves the explicit browser ACL contract: revoke PUBLIC/anon and grant authenticated only (service_role remains denied). Static tests were added to source-verification CI. No production function definition or grant has been changed.

## 5E. AI Studio Edge Function deployment drift

The live `ai-studio-assist` Edge Function is ACTIVE version 1 with `verify_jwt=true`. Its deployed `request.mjs` matches `main`, but the deployed `index.ts` and `_shared/platform-root.mjs` differ from current `main`:

- Live code queries `user_memberships` and treats an ACTIVE, globally-scoped `SUPER_ADMIN` membership with `scope=PLATFORM` and `full_control=true` as platform-root authority.
- Current `main` uses the authenticated `mnty_platform_admin_list_custom_roles()` RPC, which is registry-guarded through `private.platform_admins`; it accepts only a successful JSON-array result and does not infer root authority from membership labels.

Keep `verify_jwt=true`. The source-verification workflow already type-checks the candidate and runs strict AI Studio registry tests. Deploy the exact tested `main` files only after isolated authenticated positive/negative smoke tests; do not enable the frontend feature flag until the deployed files are read back and verified. This recheck did not deploy the function.
