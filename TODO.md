## 2026-12-03 — Critical platform-admin helper authorization correction (source candidate)

- `LIVE FINDING`: Production `public.mnty_can_platform_admin()` delegates to `public.mnty_can('admin', NULL, NULL, NULL)`. The live `mnty_active_membership` helper treats NULL tenant/business/branch filters as unscoped, and `mnty_can` grants the `admin` permission to tenant `OWNER` and `ADMIN` roles. This means an ordinary active tenant owner/admin can satisfy the legacy global platform-admin helper.
- `AFFECTED CALLERS`: live SECURITY DEFINER functions referencing this helper include `admin_create_global_ad`, `fulfill_digital_page_publish`, `review_mantigo_captain_application`, and `set_mantigo_financial_config_backend`. These are high-priority global-authority paths and require authenticated positive/negative tests after remediation.
- `SAFE FIX CANDIDATE`: added migration `20261203195000_platform_admin_helper_registry_only.sql` to replace the legacy helper body with a call to `mnty_is_registered_platform_admin()`, with an empty search_path and explicit PUBLIC/anon revokes. Added a source-contract test and CI step.
- `DEMO EVIDENCE`: the separate DEMO database already has the registry boolean RPC and the legacy helper implemented as a registry-only check; its platform-admin registry currently contains zero rows. Production does not yet have the registry boolean RPC, so the candidate migration is not deployable there until its prerequisite migration is applied.
- `POLICY FINDINGS RECONCILIATION`: live `pg_policies` inspection returned 23 policies with anon/public role scope: 14 public SELECT policies, 7 explicit deny policies using false, and 2 cron policies scoped to CURRENT_USER. This differs from the Supabase advisor's affected_count of 92 and needs reconciliation before any policy changes. Do not bulk-revoke.
- `SECURITY DEFINER INVENTORY`: 68 public SECURITY DEFINER functions are executable by authenticated; 49 use `search_path=public`, 17 use `search_path=public, pg_temp`, and 2 use an empty search_path. Only one anon-executable SECURITY DEFINER function was found; its public ad-delivery behavior was reviewed separately.
- `NO PRODUCTION MUTATION`: this change is source-only. No Production SQL, migration, Edge Function, Auth configuration, RLS policy, secrets, or business data were changed.
- `NEXT GATES`: validate the new migration on DEMO with an unregistered tenant OWNER/ADMIN and a registered platform admin; confirm tenant roles return false and registry members return true; then apply the prerequisite and helper migrations to Production only in an approved release window, verify all affected RPCs, and deploy the API candidate only after end-to-end positive/negative tests.

---

## 2026-12-03 — Production API / RPC read-only release gate audit

- `LIVE BASELINE`: Supabase Production project is `ACTIVE_HEALTHY`; deployed `api` Edge Function remains ACTIVE v19 with `verify_jwt=false`. The deployed function source hash is recorded by Supabase; the tracked integrated API candidate is not deployed. The live handler independently validates a Bearer token with Supabase Auth before protected routes.
- `SOURCE CANDIDATE`: current `main` contains a shared resource-scoped authorization module used by catalog, order-read, payment-intent, payment-read, and cash-confirm routes. Exact-head source verification passed, including Node authorization tests, route contract tests, platform-admin migration contract tests, Deno checks for both immutable v19 baseline and integrated candidate, TypeScript validation, and frontend build.
- `RPC GRANTS — READ ONLY`: `create_order_backend` is SECURITY DEFINER with EXECUTE granted to `authenticated` and `service_role`, not `anon`. Its live body binds `p_customer_id` to `auth.uid()`, validates business/tenant and active branch, requires published operational catalog/provider, resolves active items and current server-side prices, and uses an idempotency key. It still requires continued direct-RPC authorization review because its customer-membership fallback accepts an active membership in the selected tenant or an active CUSTOMER membership.
- `RPC GRANTS — READ ONLY`: `confirm_cash_payment` is SECURITY DEFINER with EXECUTE granted only to `service_role`; `anon` and `authenticated` cannot invoke it directly. Its SQL body contains tenant-level membership/role checks, so the integrated API's exact business/branch authorization check must remain mandatory before the service-role RPC call.
- `PLATFORM ROOT — BLOCKED`: Production does not currently contain `public.mnty_is_registered_platform_admin()`. The integrated API candidate calls this registry-only boolean RPC and fails closed when it is absent or errors. The tracked migration `20261203153000_platform_admin_registry_boolean_guard.sql` is not applied to Production. Do not deploy the API candidate or claim platform-root functionality until the migration is separately reviewed/applied and authenticated positive/negative tests pass.
- `SECURITY ADVISORS — REVIEW REQUIRED`: current Supabase security checks report one anon-executable SECURITY DEFINER function (`get_mnty_targeted_advertisements`), 92 objects/policies flagged for anonymous access, 68 authenticated-executable SECURITY DEFINER functions, and leaked-password protection disabled. The targeted-advertisements function was read-only inspected: it returns only active, approved, date-valid ads and uses an empty search_path with schema-qualified relations; public execution appears consistent with public ad delivery, but the remaining advisor findings require object-by-object intent and authorization review rather than blanket revocation.
- `NO PRODUCTION MUTATION`: this audit performed read-only database/function inspection only. No Production SQL, migration, Edge Function, Auth setting, RLS policy, key, order, payment, wallet, or business record was changed.
- `NEXT RELEASE GATES`: review direct RPC membership invariants and SECURITY DEFINER search paths; review the 92 anonymous-access and 68 authenticated SECURITY DEFINER advisor findings individually; enable leaked-password protection after Auth owner review; apply the registry migration only under an approved release window; then run authenticated positive/negative API tests across same-business, cross-business, same-branch, cross-branch, customer, provider, and platform-root actors. Keep Production API v19 until all gates pass.

---

## 2026-12-03 — Production API candidate release-contract follow-up

- `SOURCE CANDIDATE`: corrected the API CORS fallback to the canonical GitHub Pages origin and limited allowed origins to the canonical site plus local development hosts; removed the stale previous-owner Pages host.
- `SOURCE CANDIDATE`: branch-specific catalog reads now filter current prices to branch-neutral or requested-branch rows, preventing sibling-branch price rows from leaking into a selected branch response.
- `TESTS`: added route-level source-contract assertions and included them in exact-head source verification.
- `DEMO MIGRATION`: applied `mnty_is_registered_platform_admin()` only to the isolated DEMO project; verified the SQL function returns true for a temporarily registered Auth user and false for an unregistered user and an anonymous session. Temporary registry test rows were rolled back.
- `PRODUCTION BOUNDARY`: no Production SQL, Auth, RLS, secrets, data, or Edge Function deployment changed. The live Production API remains v19 until all candidate release gates and approval are met.

---

## 2026-12-03 — Catalog administration private-registry authorization candidate

- `P0 FINDING`: the deployed `catalog-admin` v34 source uses `mnty_can_platform_admin()` for platform-root bypass; production review found this helper delegates to the broader generic admin permission engine and is not proof of registration in `private.platform_admins`.
- `SOURCE CANDIDATE`: use the authenticated `mnty_platform_admin_list_custom_roles()` RPC in both the Edge Function and owner portal. Only a successful array response is accepted; errors and malformed results fail closed. Ordinary business users can continue loading only their RLS-visible workspaces.
- `TESTS`: add source assertions for both call paths and malformed/error registry responses; include `catalogAdminClient.ts` in source-verification path filters.
- `PRODUCTION BOUNDARY`: candidate only. Do not deploy Edge Function changes until exact-head CI and authenticated positive/negative smoke tests pass. Production remains on catalog-admin v34; no SQL, RLS, Auth, secrets, data, or Edge Function deployment changed.
- `SMOKE GATE`: prove a registered platform admin is accepted; an ordinary business owner is denied platform-root access but can load only their own workspaces; invalid/expired tokens and RPC failures fail closed.

---
## 2026-12-03 — Public directory live activation and user-facing increments

- PASS — DEPLOYED: the main Pages workflow verified live canonical CORS/GET and activated the read-only public directory. Current observed response: 10 active published businesses, 47 public products/services, 12 explicitly public current prices, and zero profiles with fully verified public-contact consent.
- PASS — PR #91: fixed formatted and Arabic-digit public contact phone validation; deployed.
- PASS — PR #92: public search now matches published product/service names and descriptions; deployed.
- PASS — PR #93: activities now have shareable direct links that expand the selected activity on arrival; deployed.
- BOUNDARY: directory is read-only. No demo data, owner/customer private records, unconsented contact fields, production database writes, or payment/admin operations were enabled.
- NEXT: finish authenticated owner-portal authorization proof, then release profile/catalog management in isolated slices; do not deploy PR #88 Edge Function changes until registered-admin and ordinary-owner positive/negative smoke tests pass.

---
## 2026-12-03 — Google AI Studio Build-style workspace and verified Super Admin entry

- `MERGED TO MAIN IN PR #84`: mounted the dedicated admin workspace with public read-only GitHub source browsing, browser-local drafts, a review surface, and an isolated standalone-HTML preview.
- `AUTHORIZATION`: Supabase Auth still establishes identity only. AppContext now checks the deployed `mnty_platform_admin_list_custom_roles()` RPC with the authenticated user's session; only a successful JSON-array response from the private `platform_admins` registry sets a separate platform-root verification flag. The application role remains `guest` until production dashboard data and operations are ready; errors, non-array values, tenant role labels, and browser data never grant access.
- `ADMIN ENTRY`: LoginModal displays verified platform-root status only after that registry check succeeds, but deliberately keeps the full admin dashboard closed until its data and operations are Supabase-authoritative and route-level guards are verified.
- `EDGE FUNCTION CANDIDATE`: AI Studio calls the same deployed registry-list RPC with the user's bearer token. The service-role key remains server-only; the browser never receives it. This source candidate is not deployed; Production remains v1.
- `TESTS ADDED`: strict registry-result tests, AI Studio request/proposal tests, sandbox preview tests, and source-safety assertions.
- `DEFAULT`: `VITE_AI_STUDIO_ENABLED=false`; the Gemini workspace remains disabled until the authenticated runtime smoke test and release approval.
- `PREVIEW BOUNDARY`: preview supports self-contained HTML/CSS/inline JavaScript in an opaque-origin sandbox with restrictive CSP. It does not run the full React/Vite app, install npm dependencies, or compile TSX.
- `DRAFT BOUNDARY`: drafts and accepted proposals remain browser-local. There are no GitHub writes, commits, rollbacks, code execution, or deployment actions.
- `NOT COMPLETE`: server-side binding of the selected membership to business/branch API scopes for every operation, durable selection/project storage, full Vite sandbox, syntax-aware editing, multi-file proposals, Git commits/rollback, and verified production Gemini integration.
- `PRODUCTION BOUNDARY`: no live Edge Function was deployed or replaced. The hardened `ai-studio-assist` source is now in `main`, but Production remains v1 with `verify_jwt=true`.
- `MIGRATION BOUNDARY`: this workspace/auth path uses the already-deployed private-registry list RPC and does not depend on the unapplied boolean RPC migration. The separate Production API candidate still requires the new migration before deployment.


# MantiqaTix Enterprise Platform — Master Production TODO & Progress Ledger

## Production API authorization review — 2026-12-03

- `PASS — READ-ONLY SOURCE INSPECTION`: reviewed deployed Production Edge Function `api` v19, its reported source hash, `user_memberships` columns and current membership SELECT policy.
- `P0 / BLOCKED`: the Edge Function has `verify_jwt=false` at the gateway but independently validates Bearer tokens with Supabase Auth before protected routes. Do not confuse this gateway setting with an unauthenticated protected API.
- `P0 / BLOCKED`: catalog, order-read, order-create and payment/cash-confirm handlers contain tenant-level membership checks that do not consistently bind membership to the requested business and branch. Details and exact remediation tests are in `docs/PRODUCTION_API_EDGE_AUTHORIZATION_REVIEW_20261203.md`.
- `NO PRODUCTION MUTATION`: no SQL, RLS policy, Auth configuration, Edge Function deployment, order, payment, wallet or customer/business record was changed.
- `NEXT`: implement and test a shared resource-scoped authorization guard in tracked Edge Function source, inspect direct RPC grants/bodies, then request a separately approved Production release. Until then, privileged operations remain blocked.

---

## Production branch-admin v7 deployment checkpoint — 2026-12-03

- `PASS — PRODUCTION DEPLOY`: deployed `business-branch-admin` to Supabase Production project `MANTIQATIX FINAL` as version `7`, with `verify_jwt=true` retained.
- `PASS — EXACT SOURCE READ-BACK`: post-deploy source read-back matched both tracked `main` files byte-for-byte: `supabase/functions/business-branch-admin/index.ts` and `authorization.mjs`.
- `PASS — SOURCE CI`: PR #70 exact-head source-verification workflow `47134602956` passed, including branch authorization Node tests and Deno type-check. PR build workflow `47134603113` passed. Main Pages deployment after merge `e5d3b4b` passed in workflows `47134858010` and `47134854769`.
- `DEPLOYED SECURITY CHANGES`: branch-scoped owners/managers cannot create sibling branches; non-root users require active business-wide membership scoped to the exact tenant and business; explicit read-only/restricted permission modes are denied; global SUPER_ADMIN membership in `MNTY-PLATFORM` remains global across target business tenants; branch organization is taken from the business record and client mismatch is rejected.
- `RUNTIME ACCEPTANCE PENDING`: no real authenticated user request was sent and no branch was created as part of this deployment. Read-only function-log query returned no matching invocation records; authenticated positive/negative acceptance remains outstanding.
- `PRODUCTION CHANGE BOUNDARY`: only Edge Function source version 7 was deployed. No database rows, schema, migration history, Auth settings, RLS policies, keys, or existing branches were changed.
- `CENTRAL SQL PERMISSION HELPER STILL OPEN`: `mnty_can_platform_admin()` remains on its current generic `mnty_can('admin',NULL,NULL,NULL)` definition and its four SQL callers remain unchanged. Current active-membership snapshot showed no non-registered OWNER/ADMIN membership (the OWNER/ADMIN rows observed belong to the registered root account); the issue is a latent authorization defect if such memberships are added later, not evidence of a current non-root account exercising platform authority.

---

## Platform-wide branch administration scope correction — 2026-12-03

- `READ-ONLY PRODUCTION EVIDENCE`: the registered global root membership is in tenant `MNTY-PLATFORM`, with role `SUPER_ADMIN`, active status, no business/branch assignment, and explicit `PLATFORM/full_control`.
- `FOLLOW-UP FINDING IN PR #66 SOURCE`: the initial branch-admin patch filtered the platform-root membership query by the target business tenant. That would incorrectly deny a registered platform root when creating a branch for a business in a different tenant.
- `MERGED TO MAIN IN PR #84 AND PR #86`: platform-root membership lookup is now independent of the target business tenant; exact business-wide manager/owner authorization remains tenant-and-business scoped. The strict root membership still requires active `SUPER_ADMIN`, a tenant assignment, no business/branch scope, and explicit platform full control.
- `ADDED REGRESSION COVERAGE`: verifies that a root membership in `MNTY-PLATFORM` remains global for another tenant, while business-scoped SUPER_ADMIN and non-root role flags remain denied. Also denies string-form read-only branch permission modes.
- `NOT DEPLOYED`: this follow-up is repository source only; the live Production `business-branch-admin` remains v6 pending successful CI and separately reviewed Edge deployment.

---

## Supabase migration-history reconciliation — 2026-12-03

- `PASS — READ-ONLY INVENTORY`: linked Production migration history contains 326 entries; this repository currently tracks only 2 SQL migration files under `supabase/migrations/`.
- These are different kinds of records (remote applied history vs. local source files). Do not assume the 324-entry difference means 324 migrations can be reconstructed safely, and do not mass-repair the remote history.
- `BLOCKED — TOOLING / HISTORY RECONCILIATION`: Supabase CLI is not installed in the current execution environment. The official CLI workflow supports `supabase migration fetch` to recover migration files from remote history, followed by `supabase migration list` to compare local and remote timestamps.
- `NEXT SAFE SEQUENCE`: install/authenticate CLI → `supabase link --project-ref moyhiluyhjsujhwlyeuu` → `supabase migration fetch` → `supabase migration list` → reconcile each missing/mismatched timestamp from source evidence → create the new change with `supabase migration new <descriptive_name>` → test on isolated staging → review `supabase db push --dry-run` output.
- `NOT APPLIED`: no DDL, SQL helper replacement, migration repair, database push, Edge Function deployment, key, RLS, Auth, or production data change was performed.
- Supporting references are recorded in `docs/PRODUCTION_PLATFORM_ROOT_AUTHORIZATION_FOLLOWUP_20261203.md`.

---

## Central platform-admin SQL authority follow-up — 2026-12-03

- `PASS — READ-ONLY PRODUCTION AUDIT`: `public.mnty_can_platform_admin()` currently delegates to `public.mnty_can('admin',NULL,NULL,NULL)`; the generic helper grants `admin` through OWNER/ADMIN role fallbacks without enforcing global platform scope for those branches.
- `AFFECTED SQL CALLERS`: `admin_create_global_ad`, `fulfill_digital_page_publish`, `review_mantigo_captain_application`, and `set_mantigo_financial_config_backend`. All four are `SECURITY DEFINER`; read-only privilege inspection found `anon` execution false and `authenticated` execution true.
- `MITIGATION — REPOSITORY ONLY`: PR #67 hardens `catalog-admin` specifically with a strict active global `SUPER_ADMIN` membership check. It does not fix the four SQL callers that still use the central generic helper.
- `FOLLOW-UP SPECIFICATION`: `docs/PRODUCTION_PLATFORM_ROOT_AUTHORIZATION_FOLLOWUP_20261203.md` proposes changing the central helper to read only `private.platform_admins` for `auth.uid()`, retaining a narrow authenticated execute grant, and testing registered/nonregistered/anonymous callers.
- `NOT APPLIED`: no Production SQL, function grant, schema, RLS policy, auth setting, registry row, or Edge Function was changed. Supabase CLI is not installed in the current runtime and package installation was unavailable, so no migration file was generated and no untracked SQL was applied.
- `PR #67 STATUS`: merged as `5212b2f2aca85ef7f92cbb9480664cf4e6d3b7b1`; exact-head build and source verification succeeded. GitHub Pages push run `47132732509` and dynamic deployment run `47132728170` completed successfully. This deployment does not update Supabase Edge Functions or database functions.

---

## Catalog platform-root authorization hardening — 2026-12-03

- `PASS — READ-ONLY PRODUCTION INSPECTION`: active Production `catalog-admin` Edge Function is version 34. Its platform-root bypass calls `public.mnty_can_platform_admin()`.
- `DATABASE CONTRACT FINDING`: the current `mnty_can_platform_admin()` implementation delegates to `public.mnty_can('admin',NULL,NULL,NULL)`. The generic permission helper also grants `admin` through some OWNER/ADMIN role rules; it does not query `private.platform_admins` directly. This does not match the catalog function's comment that the private platform-admin registry is the sole source of platform-root authority.
- `READ-ONLY MEMBERSHIP CHECK`: the private platform-admin registry contains one active platform root whose active membership has role `SUPER_ADMIN`, no business/branch scope, and `permissions.scope=PLATFORM` with `full_control=true`. The strict form is already used by the separate `catalog-platform-admin` function.
- `IMPLEMENTED IN REPOSITORY ONLY`: `catalog-admin` now derives its global bypass only from the reserved active `SUPER_ADMIN` membership with exact global scope and explicit full control. Generic OWNER/ADMIN roles and `admin=true` flags alone no longer pass that code path.
- `TEST COVERAGE ADDED`: unit tests reject business/branch-scoped roots, inactive memberships, non-root roles with admin flags, and malformed/missing full-control permissions. A source assertion prevents reintroducing the generic `mnty_can_platform_admin` call. Existing Deno type-check remains in CI.
- `NOT DEPLOYED`: this is repository code only. Production `catalog-admin` remains at version 34 until the source passes CI and a separate approved deployment is completed. No Production SQL, Auth, RLS, registry row, key, or Edge Function has been changed.
- `PR #66 STATUS`: merged as `79495457ab8bb0821ce81f3ddeb17ab7b988c252`; exact-head source checks passed. GitHub Pages main push run `47131272299` and dynamic deploy run `47131266589` completed successfully. These Pages runs do not deploy Supabase Edge Functions.

---

## Branch-creation authorization hardening — 2026-12-03

- `PASS — READ-ONLY PRODUCTION INSPECTION`: active Production Edge Function `business-branch-admin` is version 6 with `verify_jwt=true`.
- `SECURITY FINDING`: version 6 checks an active membership's role and business ID but does not require a business-wide membership (`branch_id IS NULL`). As a result, a branch-scoped OWNER, BUSINESS_OWNER, ADMIN, or MANAGER membership can pass the branch-creation authorization check for the same business. The function uses a service-role client for the insert, so the membership check is the authorization boundary.
- `DATA-INTEGRITY FINDING`: version 6 accepts `organizationId` from the request body for the new branch instead of always taking the organization from the tenant/business row.
- `STALE ORIGIN`: version 6 only permits the retired `https://islamnagy2022-eng.github.io` browser origin; the current canonical Pages origin is `https://mantiqatix.github.io`.
- `IMPLEMENTED IN REPOSITORY ONLY`: the new tracked function requires active, exact-tenant, exact-business, business-wide memberships; branch-scoped memberships are denied. Platform access requires the exact `SUPER_ADMIN` role with global scope and full-control flags. Explicit permission restrictions are honored.
- `IMPLEMENTED IN REPOSITORY ONLY`: branch organization is sourced from the existing business record; client-supplied organization mismatch is rejected. Input validation now bounds coordinates and text fields, and CORS is aligned with the canonical Pages origin.
- `TEST COVERAGE ADDED`: branch-scope mismatch, tenant/business mismatch, inactive accounts, low-privilege roles, explicit permission denial, view-only module, and strict platform-root checks are covered by unit tests. Deno type-check is added to source verification.
- `NOT DEPLOYED`: no Production Edge Function, Auth, schema, RLS, row, key, or other Supabase setting was changed. Production remains on the existing version 6 until this reviewed source passes CI and a separately approved release is performed.

---

## Search delivery checkpoint — 2026-12-03

- `PASS — PR #47`: business and product/service search now renders 20 results initially and loads additional results in increments of 20. Visible counts reset when the query, sector, or governorate changes.
- `PASS — PR #48`: added a clear-all-filters action, active-filter context, and accessible labels for the search field and clear control.
- `PASS — CI/DEPLOY`: merged changes are included in main commit `494ebd2f4c0f52bdd33dcc478aa5cce44da69932`; workflow runs `47126959834` and `47126956835` both completed successfully, including build and deploy jobs.
- `HUMAN ACCEPTANCE PENDING`: test search pagination and filter reset on a real mobile device and desktop browser with live directory data. CI does not replace browser acceptance.
- No Supabase schema, Auth, RLS, Edge Function, payment, wallet, order, or production business data was changed by these search UI PRs.
- Full Production remains `BLOCKED / NOT CERTIFIED`; the outstanding role-specific server authorization and operational gates in this ledger remain in force.

---

## Supabase identity and authentication UI checkpoint — 2026-12-03

> This checkpoint records the deployed Auth UI integration. It does not certify all role-based workspace operations or full Production readiness.

- `PASS — MAIN`: merged Auth integration commit `a8a7b52aa8e9624cd57dcbf3d8a0794efc512580`.
- `PASS — PR #63 CI`: build/TypeScript workflow `47126197253` and source-verification workflow `47126197148` both completed successfully on exact PR head `cb519239007c2f11d3da02456d416ed8c0fde1ee`.
- `PASS — PAGES DEPLOY`: push workflow `47126420339` completed successfully on the merge commit; build, source safety, TypeScript, public bundle privacy gate, deployment and canonical URL/404 smoke test all passed. Dynamic Pages run `47126416185` also succeeded.
- `IMPLEMENTED`: Login UI now uses Supabase Google OAuth and email sign-in via OTP/magic-link flow. Supabase email template settings determine whether the user receives a numeric OTP or a confirmation link; the UI supports both.
- `IMPLEMENTED`: AppContext observes Supabase Auth session changes and reads the authenticated user's current active membership snapshot using `public.mnty_active_membership` for tenant `MNTY-PLATFORM`.
- `SAFETY — VERIFIED IN SOURCE/CI`: Supabase identity starts with application role `guest`; membership names are displayed but do not directly grant a merchant/admin role. Hardcoded dashboard demo role-switch buttons were removed, and dashboard routes return to the public directory when the current application role cannot access them.
- `NOT VERIFIED — AUTH PROVIDER CONFIGURATION`: Google OAuth provider activation, OAuth Client credentials, Site URL and allowed redirect URLs were not readable through the connected tools. Confirm these in the Supabase Auth dashboard before expecting Google sign-in to complete.
- `NOT VERIFIED — EMAIL TEMPLATE / E2E`: the production email template was not inspected and no real email OTP/magic-link or Google OAuth browser journey was run. Confirm whether the template contains `{{ .Token }}` or `{{ .ConfirmationURL }}`, then test with a real user.
- `TODO / P0`: connect owner, employee, support and platform-admin membership to workspace-specific server-side authorization and business/branch-scoped data reads before enabling the corresponding dashboards. Membership discovery alone is not authorization for client-side operations.
- `PRODUCTION DATA SAFETY`: no Production schema, Auth configuration, RLS policy, Edge Function or row was modified during this UI integration.
- **Full Production remains `BLOCKED / NOT CERTIFIED`**: successful auth UI build/deployment is not proof of role-specific API authorization, catalog writes, orders, payments, wallet/finance, backups/restores or disaster recovery.

Canonical URL: `https://mantiqatix.github.io/mantiqatiX/`

---


## UI/mobile/performance checkpoint — 2026-12-03 (verified main deployment)

> This checkpoint records the latest interface changes only. It does not certify full Production readiness or replace the outstanding human acceptance checks.

- `PASS — MAIN`: current merged main commit is `ed4c37f1093c2acc17a3b35c821e0bd09a9c6d86`.
- `PASS — SEARCH UX`: PR #47 adds 20-at-a-time pagination to business and product/service search results; PR #48 adds a clear-all-filters action and accessible search labels. Existing filtering and data sources remain unchanged.
- `PASS — SPECIALTY FILTER`: main commit `8336912328c1a962e295f7fe2c8ff3bf6137c2fa` adds healthcare-specialty filtering to business and product search results.
- `PASS — IMAGE PERFORMANCE`: PR #57 adds native lazy loading and asynchronous decoding to directory cover/logo images and catalog product imagery.
- `PASS — MOBILE ADMIN UX`: PR #58 makes merchant and Super Admin navigation horizontally scrollable on tablet/mobile, with a labelled keyboard-focusable navigation group. Existing role-gated buttons and tab handlers are preserved.
- `PASS — CI/DEPLOY`: workflow run `47122769072` completed successfully on `ed4c37f`; build and deploy jobs both succeeded. Canonical Pages URL: `https://mantiqatix.github.io/mantiqatiX/`.
- `NOT VERIFIED — HUMAN ACCEPTANCE`: no authorized end-to-end browser acceptance has been recorded for every role and all affected screens. Verify the mobile sidebar by swipe/keyboard, and verify search filters, result pagination, and image loading on mobile and desktop.
- **Full Production remains `BLOCKED / NOT CERTIFIED`**: these frontend changes do not certify Supabase Auth/RLS, privileged operations, orders, payments, wallets, finance, backup/restore, disaster recovery, or all tenant/branch authorization contracts.

---


## UI delivery checkpoint — 2026-12-03 (verified deployment)

> This checkpoint supersedes the earlier commit/deployment identifiers in the historical checkpoint below. It records the UI and asset changes only; it does not certify full Production readiness.

- `PASS — CURRENT MAIN`: deployed source commit `81cbb26e2ad1dfea7063a832a99bdf84034aa0fe`.
- `PASS — PAGES DEPLOY`: workflow run `47108482983` completed successfully. Canonical URL: `https://mantiqatix.github.io/mantiqatiX/`; smoke test returned HTTP 200 and the unknown-path fallback returned HTTP 404.
- `PASS — BUILD`: TypeScript validation, Vite production build, public-directory privacy tests, source-safety checks, path-case normalization tests, owner-portal lazy-load checks and public Pages bundle checks all passed on the deployed commit.
- `PASS — UI SYSTEM`: shared responsive design tokens and layout rules are loaded by `src/main.tsx`; public directory, navigation, Super Admin workspace, merchant workspace, search, storefront/catalog, customer dialogs, AI workspace and mobile bottom navigation use the unified style system.
- `PASS — MOBILE WORKSPACES`: analytics cards/charts, catalog tables, commission tables, product detail, AI operations and live-order dialogs received responsive layout refinements.
- `PASS — ASSET PATHS`: added `src/utils/publicAssetUrl.ts` and applied Vite `BASE_URL` resolution to the official logo and AI/sector image paths. The referenced logo and AI images exist under `public/assets/`.
- `NOT COMPLETE — FULL UI ACCEPTANCE`: no authorized human browser acceptance has yet been recorded for every role and every screen. Continue screen-by-screen acceptance for directory, business storefront, customer, merchant, Super Admin, owner portal, ads, wallet, booking, messages and MantyGo.
- **Full Production remains `BLOCKED / NOT CERTIFIED`**: successful UI build and GitHub Pages deployment do not certify Auth, privileged operations, orders, payments, wallets, finance, backup/restore, disaster recovery or all Supabase RLS/RPC contracts.

### Next UI execution sequence
1. Review and verify the live directory and storefront on desktop and mobile, including real asset loading and search/filter behavior.
2. Inspect customer and owner authentication screens against the current Supabase Auth state; do not enable local/demo credential flows.
3. Complete merchant and Super Admin acceptance for catalog operations, analytics, subscriptions, commission settings, ads, orders and inbox views.
4. Record any failed screen interaction as a focused fix with a repeatable test; do not label the full interface complete until these role-based checks pass.

---

## Latest verified checkpoint — 2026-12-03 (post-deployment)

> This block supersedes older point-in-time statements below where they conflict. Historical notes remain for traceability.

- `PASS — CURRENT MAIN`: application main is at `cb19cc0b17916c766556931eeb3bfd614251a95e`. PR #38 merged branch-scoped EGP price updates; PR #42 merged lazy loading for the owner portal and isolated Pages concurrency; PR #43 merged DEMO purchase-catalog contact-consent gating.
- `PASS — PAGES DEPLOY`: run `47001770061` deployed `cb19cc0` successfully to `https://mantiqatix.github.io/mantiqatiX/`. The canonical URL smoke returned HTTP 200; an unknown path returned HTTP 404 and the custom normalization handler was present.
- `PASS — PUBLIC DIRECTORY`: live smoke remains OPTIONS=200 / GET=200 with canonical CORS and `PUBLIC_DIRECTORY_READ_ONLY`: 10 approved businesses, 47 active/available public items, 12 explicitly public prices. No business currently passes both audited public-contact consent flags, so phone, WhatsApp, address and map contact fields remain hidden.
- `PASS — OWNER PORTAL PERFORMANCE`: build outputs show the public landing chunk at 266.58 kB (gzip about 82.5 kB) and a separate lazy owner portal chunk at 270.62 kB (gzip 68.84 kB). The former 535.07 kB single-chunk warning is resolved. The owner portal loads after explicit user action and remains mounted after first load to preserve its Auth session.
- `PASS — PR #43 CI`: source run `47001579333` and Pages PR build `47001579243` succeeded. Coverage includes both no-consent/partial-consent/full-consent cases, contact output source contract, Deno type-check of the DEMO public-catalog Edge Function, existing catalog/branch/price contracts, TypeScript and frontend build.
- `PASS — DEMO FUNCTION DEPLOY`: Supabase project `MantiqatiX-DEMO` (`lkijdgqanbqjudiducjt`) now runs `demo-public-catalog` v6 with `verify_jwt=false`, unchanged from its prior public-read mode. Post-deploy read-back exactly matches all three tracked files: `index.ts`, `guards.ts`, and `contact-visibility.mjs`. Only the DEMO project was changed; Production was not deployed or mutated.
- `DEMO DATA SAFETY`: read-only state check found one active DEMO business, zero published DEMO catalogs, zero contact opt-ins and zero verified contact audits. One active DEMO branch contains stored phone/address values; v6 returns those values only if `public_contact_enabled=true` and `public_contact_consent_audit_verified=true`. No database schema or row was modified. The Edge Function's direct HTTP POST was not invoked in this session; exact deployed source read-back and CI unit/contract tests are the verification evidence.
- `BLOCKED — P0 ISSUE #15 / VERCEL PREVIEW`: PR #25 remains Draft and is 55 commits ahead / 19 behind current main. The latest READY Preview deployment for that branch still uses older commit `e1e6eb79c4bdd4ec416683ba577de4184878e9e9`, not PR #25's current head `2b6b0998988d1dba774096ebb8c9bceb8456d6f5`. It builds one 2,580.92 kB minified JavaScript chunk (gzip 629.97 kB). The preview is SSO-protected and has no authorized human browser acceptance. READY is not acceptance.
- `SUPABASE ADVISORS`: no CRITICAL findings were returned for either Production or DEMO at this check. Warning-level findings remain (including SECURITY DEFINER execute grants, RLS initplan/permissive-policy performance findings, and Production anonymous-access policy findings); they need individual review against actual function bodies, grants and intended public usage. Do not mass-revoke these permissions.
- `BLOCKED — REPOSITORY GUARDRAILS`: GitHub still reports `main.protected=false`. The available GitHub connection cannot create repository rulesets/branch protection; set reviewed-PR and required-check protections in repository settings.
- `NOT VERIFIED`: authorized browser acceptance for customer OTP, owner OTP, branch switching, item/profile/price edits and manual WhatsApp handoff remains outstanding.
- **Full Production:** `BLOCKED / NOT CERTIFIED`. The deployed read-only directory and DEMO purchase-catalog fix do not certify Production orders, merchant/admin privileged operations, payments, wallet, finance, backup/restore, disaster recovery or all RLS/RPC contracts.

### Next execution sequence
1. Reconcile PR #25 on a new branch from current `main`; preserve newer public Pages, owner portal, price editor and DEMO privacy work. Resolve each conflict by contract, not wholesale overwrite.
2. Run the full source/unit/Deno/TypeScript/build matrix on that exact commit, then confirm the Vercel Preview deployment uses the same SHA.
3. Obtain authorized human browser acceptance for customer OTP, owner OTP, directory/catalog reads, branch switch, item/profile/price edits, and manual WhatsApp handoff.
4. Review each Supabase warning individually; do not change grants or RLS policies solely to reduce advisor counts.
5. Enable main-branch ruleset protection and keep financial, payment, order and privileged admin flows blocked until their server-side contracts and negative authorization tests are verified.

> **تحديث حوكمي 2026-12-01:** جميع حالات VERIFIED ونسب 100% وادعاءات 99/99 و23/23 الواردة أدناه تاريخية وغير معتمدة كدليل حالي. الحالة الافتراضية لكل بند هي NOT VERIFIED إلى أن يعاد تشغيل الاختبارات والتحقق من نفس Commit. المرجع الإلزامي: `PROJECT_CONTINUITY.md`. المستودع الأساسي هو `MantiqatiX/mantiqatiX`، ويستخدم `MantiqatiX/Manty` كمصدر مساعد للمراجعة والنقل الانتقائي فقط.

## تقدم تدقيق المصدر — 2026-12-01
- `PASS — CI 46669327380`: تم التحقق للقراءة فقط من مشروع Supabase النشط `MANTIQATIX FINAL` ومعرّفه `moyhiluyhjsujhwlyeuu`.
- `PASS — CI 46669327380`: توحيد المرجع في `src/lib/supabaseClient.ts` و`.env.example` و`server.ts`.
- `PASS — CI 46669327380`: إزالة مفتاح Service Role من عميل Supabase المشترك القابل للاستيراد في المتصفح.
- `PASS — CI 46669327380`: تعطيل مسارات نقل JSON المحلي إلى Supabase والعكس، وتعطيل المزامنة الخلفية للكتالوج.
- `PASS — CI 46669327380`: إضافة شرط أسرار قوية لتشغيل الخادم في Production.
- `PASS — CI 46669327380`: إضافة `npm run verify:source` وGitHub Actions لفحص المصدر وTypeScript والبناء.
- `PASS`: تشغيل `npm install` و`npm run verify:source` و`npm run lint` و`npm run build` على نفس رأس PR #4؛ كل الخطوات نجحت.
- `TODO / P0`: تدقيق كل مسارات API والصلاحيات والعزل بين الأنشطة والفروع، وإجراء اختبارات تشغيلية للمسارات الحساسة.
- `PASS — SOURCE CHANGE / CI PENDING`: إضافة قفل HTTP 410 لمسار `DELETE /api/businesses/:id` غير المغطى سابقًا بقائمة الإيقاف، وإضافة assertion في `verify-source`؛ لا يُعد هذا تنفيذ حذف Supabase.
- `TODO / P0`: تحديد عقود واختبارات مسارات intake العامة (`contact`, `ads`, `bookings`, `MantyGo requests`) والتحقق من التحقق من المدخلات، منع الإساءة، وربط الهوية عند الحاجة.
- `SOURCE CHANGE / CI PENDING`: قفل تعديلات MantyGo الخاصة بالعروض والتفاوض والقبول والرسائل والحالة والتقييم وإدارة القنوات عبر HTTP 410؛ إنشاء طلب الخدمة والقراءة العامة يظلان منفصلين. لا تُعاد التعديلات إلا بعد فرض هوية Supabase موثقة ونطاق مالك الطلب/النشاط واختبارات تشغيل موجبة وسالبة.
- `SOURCE CHANGE / CI PENDING`: تقوية استقبال طلبات التواصل والإعلانات بقائمة حقول مسموحة، والتحقق من النوع والطول والهاتف والبريد والمدة والميزانية، وتوليد الهوية والحالة من الخادم، ووضع حدود لعدد السجلات المحفوظة. ما زالت اختبارات التشغيل ووسائل منع الإغراق الموزع مطلوبة.
- `SOURCE CHANGE / CI PENDING`: إيقاف `POST /api/bookings` القديم الذي يكتب مباشرة إلى مخزن JSON المحلي دون عقد تحقق/منع إساءة موثق؛ لا يُعاد تفعيله قبل نقل الاستقبال إلى عقد موثوق واختبارات تشغيلية.
- `TODO / P0`: إكمال اختبارات التشغيل لمسارات الكتالوج المحمية ومزامنة MantyGo والنسخ الاحتياطي؛ فحص المصدر وحده لا يثبت سلوك الصلاحيات.
- `TODO / P0`: إزالة اعتماد التشغيل على `.data/production-live-db.json` وبيانات Seed، وتحويل الهوية والكتالوج والطلبات والعمليات إلى عقود Supabase المعتمدة قبل السماح بتشغيل Production.
- `SOURCE CHANGE / CI PENDING`: تعديل مفتاح rate limiting لاستخدام `req.ip` بدلًا من قراءة `X-Forwarded-For` مباشرةً من الطلب؛ يجب اختبار النشر خلف proxy موثوق وضبط trust proxy صراحةً قبل الاعتماد على IP الحقيقي للعميل.
- `TODO / P1`: تقسيم حزمة JavaScript لأن CI أظهر تحذيرًا غير مانع لحزمة تتجاوز 500 KB.
- `TODO`: نقل وظائف Manty المتوافقة تدريجيًا بعد مطابقة الواجهات مع Edge/RPC/RLS ومخطط قاعدة البيانات الحالي.
- `IMPLEMENTED / VERIFY IN CI`: إضافة حاجز تشغيل يمنع خادم R7 المحلي من العمل في Production حتى اكتمال ترحيل Supabase وتدقيق الصلاحيات.
- `IMPLEMENTED / VERIFY IN CI`: توثيق جرد أمني لـ 139 مسار API في `docs/R7_API_SECURITY_INVENTORY_20261201.md`؛ المراجعة كشفت مسارات عالية الخطورة تتطلب إعادة تصميم.
- `TODO / P0`: استبدال إصدار الجلسات القائم على role من العميل وواجهات الحالة الكاملة والعمليات المالية/النسخ الاحتياطي القديمة بعقود مصادق عليها من الخادم.
- **Production:** لم يتم إجراء أي تعديل على قاعدة البيانات أو Auth أو RLS أو Storage أو Edge Functions؛ الجاهزية الكاملة ما زالت `BLOCKED / NOT CERTIFIED`.

## تنفيذ تدقيق واجهات R7 — 2026-12-01 (فرع الحماية)
- `PASS — CI 46674288169`: تعطيل واجهات الحالة الكاملة وعمليات commit-all وإصدار JWT بصلاحية يحددها العميل واستعادة كلمة المرور غير المثبتة وعمليات المحفظة والقيود المالية والنسخ الاحتياطي/rollback القديمة بإجابات HTTP 410.
- `PASS — CI 46674288169`: إضافة قائمة إيقاف مركزية تضم 59 قيدًا على مسارات API غير المحمية أو التي تكشف معلومات خاصة/مالية أو تغيّر بيانات حساسة؛ تبقى قراءات الدليل العامة ومسارات استقبال محددة متاحة للمعاينة.
- `PASS — CI 46674288169`: إيقاف بيانات الدخول التجريبية ومفاتيح Paymob/Gemini وكلمات مرور العملاء والمشتركين من seed data، ومنع تخزين هذه الأسرار في localStorage.
- `PASS — CI 46674288169`: بدء كل جلسة كزائر، وإزالة الدور المخزن محليًا، ومنع العميل وصاحب النشاط من اكتساب صلاحية عبر تسجيل دخول محلي تجريبي.
- `PASS — CI 46674288169`: ربط دخول الإدارة في المعاينة برد خادمي ناجح ورمز جلسة؛ التشغيل يتطلب `ENABLE_LEGACY_DEMO_AUTH=true` وكلمة مرور preview من متغير بيئة، ولا يعمل في Production.
- `PASS — CI 46674288169`: إضافة اختبارات ثابتة لعدد أقفال API، منع استعادة الأدوار من المتصفح، إزالة كلمات المرور التجريبية، ومنع إصدار دور إداري من العميل.
- `TODO / P0`: دمج Supabase Auth الفعلي وربط app_metadata/عضوية النشاط من الخادم، ثم إعادة بناء APIs على Edge Functions/RPC/RLS واختبار كل دور ونطاق نشاط وفرع.
- **التحقق:** CI run `46674288169` على رأس PR #6 / commit `b9ac9ddbc30a9d50892159f9fa7728336a7a7c0b` نجح في التثبيت وفحص المصدر وTypeScript وبناء Vite.
- **Production:** قاعدة البيانات وAuth/RLS/Storage/Edge Functions ما زالت دون أي تعديل؛ حاجز تشغيل R7 في Production يبقى فعالاً.

## خريطة دمج عقود Supabase الحالية — 2026-12-01
- `IMPLEMENTED / DOCUMENTED`: إنشاء `docs/MANTY_SUPABASE_INTEGRATION_MAP_20261201.md` بناءً على جرد قراءة فقط للمشروع النشط.
- `PASS — READ ONLY INVENTORY`: تم توثيق 138 جدولًا عامًا و317 migration و43 Edge Function، مع 1 tenant و1 organization و10 branches و34 membership و10 businesses و49 catalog item و30 price row و965 directory listing.
- `PASS — SOURCE REVIEW`: تحديد عقود `public-catalog` و`catalog-admin` و`order-create` و`order-status-update` وتسجيل النشاط والفروع والاعتماد والدفع والتسوية.
- `BLOCKED / TODO`: أسعار الكتالوج لا تزال محجوبة داخل `catalog-admin` برسالة `CATALOG_PRICE_WRITES_TEMPORARILY_DISABLED` حتى إتمام RC486 Production verification.
- `TODO / P0`: ربط الواجهة بـ Supabase Auth و`user_memberships` وprivate platform-admin registry قبل إعادة تفعيل أدوار العميل وصاحب النشاط والإدارة.
- `TODO / P0`: إعادة بناء كتالوج الواجهة على `catalog_items` و`catalog_item_prices` و`catalog_item_options` وعقد `catalog-admin`، والقراءة العامة من `public-catalog`.
- `TODO / P0`: إعادة بناء الطلبات على `order-create` و`order-status-update`، ثم الدفع والاشتراك والتسوية عبر Edge Functions الحالية.
- `TODO / P1 SECURITY`: مراجعة warning واحدة لـ anon SECURITY DEFINER و66 authenticated SECURITY DEFINER و92 anonymous-policy findings وAuth leaked-password protection؛ لا تُجرَ أي تغييرات واسعة على RLS اعتمادًا على العدّ المجمع وحده.
- **Production:** الخريطة موثقة فقط؛ لم يتم تنفيذ أي DDL أو تعديل Auth أو RLS أو Edge deployment أو بيانات إنتاج.

## حالة التنفيذ الإجمالية (Master Production Execution Status)
- **الحالة العامة:** `NOT VERIFIED` — لا يوجد حتى الآن دليل قابل لإعادة التشغيل يثبت اكتمال جميع الأنظمة أو 23 بوابة اعتماد أو الجاهزية التجارية.
- **إصدار قاعدة البيانات والخادم:** `production-v19-flexible-commission` (24 جدولاً ومجموعة بيانات إنتاجية فعلية).
- **السياسة المالية المعتمدة (Financial & Commission Policy):**
  - **الوضع الافتراضي للجميع:** `كله صفر (0)` — 0 ج.م عمولة و0% نسبة عمولة و0 ج.م اشتراك شهري (`adminConfiguredPricing: false`) حتى تقوم الإدارة العليا بتحديد العمولات أو الاشتراكات.
  - **أنماط احتساب العمولة من الإدارة (4 أوضاع + الوضع المجمع):**
    1. رقم ثابت على الأوردر (`fixed_per_order`)
    2. رقم ثابت على القطعة (`fixed_per_item`)
    3. نسبة مئوية على الأوردر (`percentage_per_order`)
    4. نسبة مئوية على القطعة (`percentage_per_item`)
    5. مدمج شامل (`all_combined`)
  - **الخصم التلقائي الفوري:** تحتسب العمولة عند إصدار الطلب وتُخصم تلقائياً من محفظة صاحب العمل (`wallet_biz_${businessId}`) وتُضاف لمحفظة الإدارة العامة (`wallet_admin_main`) مع قيد مالي موثق في السجل.

---

## سجل المهام التفصيلي (Section 3 Continuous Execution Ledger)

| # | القسم / المهمة | الحالة | الدليل والملفات المنفذة |
|---|---|---|---|
| 1 | **القسم 4:** استكمال الموقع والواجهات (الكتالوج، 15 قطاعاً، صفحات الأنشطة، العميل، التاجر، Super Admin، CRM، المحافظ، التقارير) | `NOT VERIFIED` | `src/App.tsx`, `src/components/admin/AdminQuickActionModal.tsx`, `src/components/common/LiveOperationsAndOrdersModal.tsx` |
| 2 | **القسم 5:** Backend وقاعدة البيانات الفعلية (Pagination بـ 20 سجلاً، Filtering، Sorting، Transactions، منع التكرار) | `NOT VERIFIED` | `server.ts`, `src/utils/masterProductionDirectiveEngine.ts`, `.data/production-live-db.json` |
| 3 | **القسم 6:** نظام تسجيل الدخول والهوية الكامل (Gmail/Supabase Auth، تسجيل، تحقق بريد، استعادة حساب، تجديد الجلسة، عزل الأدوار) | `NOT VERIFIED` | `src/components/auth/LoginModal.tsx`, `server.ts` (`/api/auth/login`, `/api/auth/register`, `/api/auth/verify-email`, `/api/auth/recover`, `/api/auth/refresh`, `/api/auth/logout`) |
| 4 | **القسم 7:** الأمان الشامل وحماية الثغرات (RBAC، RLS، منع IDOR، Sanitization، Rate Limiting 300 req/min، Security Headers) | `NOT VERIFIED` | `server.ts`, `src/utils/masterProductionDirectiveEngine.ts`, `supabase/migrations/20261110_mantiqatix_master_production_schema.sql` |
| 5 | **القسم 8:** الأمان المالي والعمولات والاشتراكات والمحافظ (الافتراضي كله صفر + 4 أنماط عمولة + خصم تلقائي من محفظة التاجر + Idempotency) | `NOT VERIFIED` | `src/utils/liveOrderFulfillmentEngine.ts`, `src/components/admin/AdminQuickActionModal.tsx`, `server.ts` (`/api/orders`, `/api/finance/audited-transaction`) |
| 6 | **القسم 9:** استيراد وتصدير البيانات (CSV / XLSX / Tabular Validator) بتصنيف `Activity → Specialty` وسجل التعديلات | `NOT VERIFIED` | `server.ts` (`/api/data/import-csv`, `/api/data/export-csv`), `src/components/common/LiveOperationsAndOrdersModal.tsx` |
| 7 | **القسم 10:** التكامل الكامل لـ CRM والتسويق عبر الـ 9 مراحل (`Spend → Reach → Click → Lead → Qualified → Registration → Activation → Conversion → Revenue`) | `NOT VERIFIED` | `src/utils/masterProductionDirectiveEngine.ts`, `server.ts` (`/api/crm/funnel`, `/api/crm/leads`) |
| 8 | **القسم 11:** تطبيق Android WebView Wrapper وإعدادات الربط بـ `mantiqatix.com` | `NOT VERIFIED` | `android-webview-wrapper/AndroidManifest.xml`, `android-webview-wrapper/build.gradle.kts`, `android-webview-wrapper/src/main/java/com/mantiqatix/app/MainActivity.kt` |
| 9 | **القسم 12:** الاختبارات الشاملة المؤتمتة (99 اختبار وحدة وتكامل + التحقق البصري بـ Playwright CLI بدون أخطاء) | `NOT VERIFIED` | `src/utils/*.test.ts` (ادعاء تاريخي 99/99 — غير معاد التشغيل والتحقق) |
| 10 | **القسم 13 & 14:** النسخ الاحتياطي، اختبار الاستعادة الفعلي (`Restore Verification`)، وخطة التراجع (`Rollback`) | `NOT VERIFIED` | `server.ts` (`/api/production/backups/verify-restore`, `/api/production/rollback`), `.data/backups/` |
| 11 | **القسم 15:** مراقبة الأداء والموارد وقاعدة البيانات الحية (`GET /api/monitoring/metrics`) | `NOT VERIFIED` | `server.ts`, `src/components/common/LiveOperationsAndOrdersModal.tsx` |
| 12 | **القسم 16–19:** بوابات الإطلاق الـ 23 (`23/23 VERIFIED`)، حزمة الإطلاق الكاملة المضغوطة (`ZIP`)، والتقرير النهائي الشامل | `NOT VERIFIED` | `public/releases/mantiqatix-production-release-v19.zip`, `MANTIQATIX_MASTER_FINAL_REPORT.md` |

- `SOURCE CHANGE / CI PENDING`: تعطيل واجهتي قراءة وكتابة الإشعارات القديمة لأنهما لا تفرضان هوية أو نطاق جمهور موثوق؛ لا تُعاد الخدمة إلا عبر قناة إشعارات مصادق عليها مع تصفية حسب الدور/النشاط واختبارات صلاحيات.


## إصلاح نشر GitHub Pages — 2026-12-02
- `IMPLEMENTED`: ضبط Vite على `/mantiqatiX/` فقط عند البناء مع `GITHUB_PAGES=true`، مع إبقاء مسار الجذر `/` في التطوير وVercel.
- `IMPLEMENTED`: إضافة `.github/workflows/deploy-github-pages.yml` لبناء الواجهة الثابتة عبر `npm run verify:source` و`npm run lint` و`npm run build`، ثم نشر مجلد `dist` عند الدفع إلى `main`.
- `IMPLEMENTED`: تشغيل خطوة البناء نفسها عند فتح/تحديث Pull Request، مع تخطي النشر الفعلي في أحداث Pull Request.
- `PASS — CI #46833544488`: على رأس PR #18 / commit `51b7e2edcae3f3cdb6a8bcd22537dfa3a34a43c3` نجح `npm run verify:source` و`npm run lint` وبناء Vite بمسار Pages.
- `PASS — Pages deploy #46833692064`: بعد دمج PR #18، تم بناء `dist` ورفعه ثم نشره بنجاح على GitHub Pages من commit `d9de76c63acde9d3649f42cf6af089f1ead3ec62`. سجل النشر يعرض `Reported success` والرابط `https://mantiqatix.github.io/mantiqatiX/`.
- `NOT VERIFIED`: لم يتوفر تحقق متصفح مستقل من محتوى الصفحة على هاتف المستخدم؛ المطلوب إعادة تحميل الرابط والتحقق بصريًا بعد تحديث ذاكرة التخزين المؤقت.
- **حدود الاستضافة:** GitHub Pages تستضيف ملفات الواجهة الثابتة فقط؛ لا تشغّل Express `server.ts` أو واجهات `/api/*`. لا يعني إصلاح تحميل الصفحة اعتماد جاهزية وظائف الخادم أو تسجيل التاجر أو الإنتاج الكامل.
- **السلامة:** تم تحديث `main` فقط عبر دمج PR #18 الخاص بالنشر الثابت؛ ظل PR #17 منفصلًا ومفتوحًا دون دمج. لم يحدث أي تعديل على Supabase أو Vercel Production أو مفاتيح/بيانات الإنتاج.


## GitHub Pages PWA base-path hardening — 2026-12-02
- `IMPLEMENTED / NOT VERIFIED`: created branch `fix/pages-pwa-basepath-20261202` from `main` after PR #18 deployed the static frontend successfully.
- Changed the viewport to device width for mobile rendering.
- Made manifest, icon and Open Graph image references honor Vite's `%BASE_URL%` at build time.
- Registered the service worker under `import.meta.env.BASE_URL` and its matching scope.
- Updated service-worker cache, fallback, API exclusion and notification URLs to resolve relative to the registration scope; bumped the cache to v14.
- Changed manifest `id`, `start_url`, `scope` and icon paths to be relative so both repository subpath hosting and root hosting resolve correctly.
- `NOT VERIFIED`: exact-branch source-safety, TypeScript and Pages build must pass in PR CI; service-worker installation and browser rendering remain runtime checks.
- `main` and Supabase/Vercel Production remain unchanged.

## Public GitHub Pages data-safety gate — 2026-12-02
- `IMPLEMENTED / CI PENDING`: public GitHub Pages build is isolated from the local demo application. When Vite `BASE_URL` is `/mantiqatiX/`, the app renders a truthful public-directory readiness page instead of mounting the local AppContext.
- `IMPLEMENTED / CI PENDING`: public HTML metadata no longer claims that live catalog, checkout, subscription or payment flows are already available.
- `IMPLEMENTED / CI PENDING`: the Pages workflow runs `verify:pages-public` after the static build. It checks the project base path, requires the readiness gate in the generated bundle, and rejects known seed-business/subscriber identifiers in public JavaScript assets.
- Reason: current AppContext otherwise initializes public directory state from `INITIAL_BUSINESSES` / `INITIAL_PRODUCTS` and browser localStorage, while GitHub Pages deploys only a static Vite build and does not run the Express `server.ts` API.
- Vercel Preview remains the development surface and is not changed by this Pages-only gate.
- `NOT VERIFIED`: exact-head Pages CI must pass; inspect the produced artifact and then verify the deployed origin on mobile. No Supabase Production or Edge change is included.

### Public Pages verifier correction — 2026-12-02
- First PR CI run 46862900654 confirmed the readiness page rendered but found the known demo business identifiers still present in the public bundle. The runtime guard inside src/App.tsx was therefore insufficient; deployment was blocked.
- Corrected implementation: restore src/App.tsx unchanged and use a dedicated src/public-pages.tsx entry selected only by the GitHub Pages build's Vite HTML transform. Vercel/local Preview keeps src/main.tsx.
- The bundle verifier remains strict; it must pass without removing the known seed markers from the denylist.
- Status remains IMPLEMENTED / CI PENDING until the next exact-head checks pass.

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


## Public directory canonical GitHub Pages origin — 2026-12-02
- `IMPLEMENTED / CI PENDING`: tracked the currently deployed Production `public-catalog-directory` Edge Function source (version 22) in this repository, including its four shared helper modules.
- Set `https://mantiqatix.github.io` as the canonical CORS origin and removed the retired pre-migration host from the tracked allowlist.
- Changed default activity/product/cover image paths to `https://mantiqatix.github.io/mantiqatiX/` and the CORS fallback to the canonical host.
- Added a source verifier and CI path coverage for `supabase/**` changes.
- **NOT DEPLOYED:** this PR changes repository source only. The active Production Edge Function remains version 22 until a separately reviewed and explicitly authorized deployment; no Production database, Auth/RLS, keys, data, or deployed functions were changed.
- Note: current GitHub Pages intentionally serves the public readiness gate. The CORS update is required before the live public directory is activated on that host.

### Default public directory imagery — 2026-12-02
- `IMPLEMENTED / CI PENDING`: copied the 18 SVG placeholders referenced by the deployed directory function from `MantiqatiX/Manty/apps/catalog-frontend/public/legacy/` into this repository's `public/legacy/` tree.
- This removes the previous dependency on the old Manty/Pages hostname for default activity and catalog imagery. The image URLs now resolve under `https://mantiqatix.github.io/mantiqatiX/legacy/...`.
- Extended `verify:public-directory-paths` to fail CI if any of the 18 referenced SVG files are missing.
- No production Edge deployment was made; the tracked source is staged for review only.
 
## Public GitHub Pages directory integration — 2026-12-02
- `IMPLEMENTED / CI PENDING`: added an isolated public Pages directory client and landing page; it calls only the read-only Production `public-catalog-directory` Edge Function with the anon/publishable key.
- `IMPLEMENTED / CI PENDING`: the page is disabled by default. Pull-request builds always force `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED=false`; the live Pages build requires both `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED=true` and `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED=true` after the Production Edge release is separately reviewed.
- `IMPLEMENTED / CI PENDING`: added a pure response mapper and tests for active/public business filtering, platform showcase handling, explicit item availability, current/visible prices and audited public-contact consent.
- `IMPLEMENTED / CI PENDING`: the public page shows 20 activities initially, offers client-side “عرض المزيد” increments, and has search/category filters and public catalog details. It has no fallback to local seeds or DEMO.
- `IMPLEMENTED / CI PENDING`: Pages verifier now requires the read-only directory client and rejects demo fixtures plus privileged secret references in the public bundle. Deployment is restricted to `main`.
- `WAIT / NOT VERIFIED`: keep the launch variable false until the currently deployed Production Edge Function is confirmed to allow `https://mantiqatix.github.io` via CORS. The repository-tracked Edge Function source is not proof of deployment.
- **No Production mutation:** no Supabase database, Auth, RLS, Storage, Edge Function, Vercel Production, payment, wallet, settlement, customer or business record was changed.
- **Next exact action:** run the new PR CI; after review, deploy the updated public directory Edge Function only with separate owner authorization, verify GET/CORS from the canonical Pages origin, then enable the Pages flag and anon key.
- Full platform remains `BLOCKED / NOT CERTIFIED`; merchant/admin authorization, catalog writes, orders, payments and financial contracts remain separate P0 gates.

- `IMPLEMENTED / CI PENDING`: public Pages activation now requires both `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED=true` and the independent `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED=true`; either missing or false value keeps the public page on the readiness gate.
- `PASS — LIVE READ ONLY INSPECTION`: Production project `MANTIQATIX FINAL` is `ACTIVE_HEALTHY`; deployed `public-catalog-directory` is active at version 22 with `verify_jwt=false`.
- `BLOCKED`: live version 22 CORS allows only the former GitHub Pages host and resolves default images under the former project path. The tracked source in the repository has the canonical `https://mantiqatix.github.io` origin and lowercase `/mantiqatiX/` image base, but is not deployed. Do not set either activation variable until the separately authorized Edge Function release and canonical-origin smoke test pass.
- `IMPLEMENTED`: public client sends the publishable/anon key only as `apikey`; it does not misuse it as an `Authorization: Bearer` user JWT.

- `PASS — READ-ONLY CONTENT INVENTORY (2026-12-02)`: Production aggregate query found 1 active non-test tenant, 10 active public-directory businesses with active provider profiles, and 10 with active branches. Of these, all 10 have owner publication enabled. Selected-branch scoping returned 47 active/available items and 12 current visible-price items across 1 business. **Zero** businesses currently satisfy both audited public-contact consent flags, so the public page must not show phone/WhatsApp/address/map links for any business yet. Counts are a timestamped aggregate snapshot, not a publication approval.

- `IMPLEMENTED / CI PENDING`: added `scripts/verify-pages-workflow-safety.mjs` to ensure the publishable key and launch flags reach only non-PR builds on `main`; the anon key must remain empty in pull-request and non-main builds. Both Pages and source-verification workflows run this guard.
- `IMPLEMENTED`: corrected the workflow expression so `||`` cannot fall through to expose the production Actions secret in a pull-request build. No run for PR #27 has appeared in the GitHub Actions status query; no CI success is claimed.
- `IMPLEMENTED / CI PENDING`: added defensive HTTPS host checks for WhatsApp and Google Maps links, plus tests that verify malicious external hosts are discarded. Eight mapper/gate tests are present.

- `IMPLEMENTED / CI PENDING`: adjusted price mapping to match the actual Production Edge response, which intentionally emits only `catalog_item_id`, `branch_id`, `currency`, and `unit_price` after server-side visibility/effective-date filtering. The tests now use that exact sanitized shape and separately reject stale/inactive prices when metadata is present.
- `IMPLEMENTED / CI PENDING`: extended the Pages bundle verifier to require `apikey`-only public requests and the independent CORS verification gate.


## Public Pages directory hardening — 2026-12-02
- `IMPLEMENTED / DEPLOYED`: Supabase Production `public-catalog-directory` advanced to active v24. Server-side `sanitizePublicText` strips phone-like sequences, contact-labelled lines, emails and direct contact URLs from public activity/item descriptions and selected labels. This closes the observed bypass where profile/provider descriptions exposed phone numbers while dedicated public-contact consent fields were false.
- `PASS — ISOLATED UNIT TESTS`: 3 Node tests passed for local sanitizer behavior, including Egyptian mobile/Arabic-digit and spaced number cases, email/WhatsApp URL removal and short quantity/year retention.
- `NOT VERIFIED`: exact-head GitHub Actions, full Pages build, full test suite, Deno type-check and post-v24 live GET/CORS verification remain pending.
- `BLOCKED`: do not set `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED` or `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED` to true, do not mark PR #27 ready, and do not merge until the remaining release gates pass.

## Public directory hardening follow-up — 2026-12-02
- `PASS / DEPLOYED`: Production `public-catalog-directory` advanced from v24 to active v25. Expanded the text sanitizer to remove international phone numbers formatted with spaces, dots, parentheses or hyphens; the v25 source was read back from Supabase.
- `PASS — LOCAL REGRESSION`: three isolated Node tests pass against the v25 sanitizer source, including the previously missed international formatted-phone case. This is not a substitute for the full repository test suite.
- `PASS — SOURCE FIX`: corrected the privacy test module import path from `../supabase` to `../../supabase` (the test is in `src/lib`).
- `NOT VERIFIED`: GitHub Actions, complete 11-test suite, Deno type-check, TypeScript, full Pages build, and post-v25 browser-origin GET/CORS response still have no verification evidence.
- `BLOCKED`: both public directory activation variables remain false; PR #27 remains draft/unmerged.

- `PASS — LOCAL CORS LOGIC`: 3 isolated Node checks passed for the current response-header rules (canonical Pages origin, hostile-origin rejection, and preflight headers including `apikey`). This does not replace the post-v25 HTTP/CORS test from the real Pages origin.
- `PASS — STATIC WORKFLOW SAFETY`: ran the Pages secret/activation gate verifier against the current workflow contents; it confirmed only non-PR builds on `main` can receive the publishable key or enabled flags. This is source-level validation, not GitHub Actions CI.

## 2026-12-02 — Exact-head CI verification follow-up (20:00 UTC)
- `PASS — PR #27 HEAD`: commit `60c1612f10e9c1425b57fe9474bba715cad3d2b0` has successful GitHub Actions runs: source verification #203 (`46940244629`) and Pages workflow #127 (`46940244624`).
- `PASS — 11/11 directory tests`: all publication, consent, price, read-only response, CORS gate, host-validation and text-sanitizer tests passed.
- `PASS — source verification`: Pages release/secret guard, source-safety checks, public-directory path verification, Deno Edge Function type-check, TypeScript validation and production frontend build all completed successfully.
- `PASS — Pages PR build`: case-normalization checks (8 cases), TypeScript, static Pages build and public-bundle checks passed. PR build log confirms both launch flags were `false` and the anon key was empty; artifact upload and deploy were correctly skipped for the `pull_request` event.
- Supabase Production project remains `ACTIVE_HEALTHY`; `public-catalog-directory` is active at version 25 (`verify_jwt=false`). Read-back confirms the canonical CORS origin and `/mantiqatiX/` asset base in deployed source.
- Live origin GET/OPTIONS HTTP headers still have not been captured. The container could not resolve the Supabase hostname, and no invocation of this function appeared in `function_edge_logs` during 18:00–20:00 UTC on 2026-12-02.
- Keep both launch variables false and PR #27 unmerged until a browser-origin GET returns HTTP 200 with `accessMode: PUBLIC_DIRECTORY_READ_ONLY` and the exact canonical `Access-Control-Allow-Origin` header. The PR's CI status is now PASS; only the live/browser release gate remains for this directory work.

---

## Google AI Studio Build-equivalent workspace — 2026-12-03

> Target: evolve MantiqatiX into a browser-based AI development workspace with a Google AI Studio Build-like interaction model. This is a product target, not a claim that Google AI Studio source code or proprietary services have been copied. Keep existing MantiqatiX business/catalog functionality intact.

### P0 — Workspace shell and visual parity
- [ ] Audit the current application routes, layout components, design tokens, and existing AI workspace before changing UI.
- [ ] Build the responsive three-area workspace shell: project/navigation sidebar, AI conversation/instructions panel, and live app preview/editor area.
- [ ] Add collapsible/resizable panels and persistent panel sizing where practical.
- [ ] Add project selector, new project, rename, duplicate, archive, and recent-project navigation.
- [ ] Add conversation history per project, new chat, rename chat, and restore previous conversation.
- [ ] Match the interaction hierarchy and density of AI Studio Build while retaining MantiqatiX branding and accessibility.
- [ ] Verify RTL Arabic and LTR English layouts, keyboard navigation, tablet, and mobile behavior.

### P0 — Live preview and code workspace
- [ ] Implement a sandboxed live preview for the active project with loading, error, refresh, and open-in-new-tab states.
- [ ] Ensure preview updates after accepted code changes without requiring a full manual deployment.
- [ ] Add a project file tree with folders, search, create, rename, move, and delete operations.
- [ ] Add a code editor with syntax highlighting, file tabs, unsaved-change state, and basic formatting.
- [ ] Add preview/editor split view, responsive viewport presets, and full-screen preview.
- [ ] Add clear handling for build errors, runtime errors, and missing assets; surface actionable diagnostics.
- [ ] Define and enforce sandbox boundaries so generated project code cannot access platform secrets or privileged host capabilities.

### P0 — AI developer workflow
- [ ] Verify the existing Gemini integration and identify the supported model/API contract before implementation.
- [ ] Connect the AI workspace to the selected Gemini model through a server-side/Edge Function boundary; never expose provider secrets in browser bundles.
- [ ] Support natural-language requests to create, explain, and modify the active project.
- [ ] Implement structured change plans showing affected files and intended edits before applying changes.
- [ ] Apply multi-file edits as a validated project change set with preview, accept/reject, and rollback.
- [ ] Preserve conversation context and project context across turns.
- [ ] Add streaming responses, stop generation, retry, and clear failure states where supported by the provider.
- [ ] Add context controls for selected files, project instructions, and relevant diagnostics.
- [ ] Add AI safety limits: file/path allowlists, output validation, secret redaction, and explicit approval for destructive operations.

### P1 — Project persistence and version history
- [ ] Persist projects, file contents, metadata, and conversations for the authenticated owner.
- [ ] Enforce tenant/user ownership in database policies and server-side authorization; do not rely on client-side role labels.
- [ ] Add autosave with visible save status and recovery after refresh or interrupted sessions.
- [ ] Add project snapshots/version history and restore a previous version.
- [ ] Add export/import of a project archive with validation and size limits.
- [ ] Add project deletion/archive confirmation and retention behavior.

### P1 — GitHub and deployment workflow
- [ ] Connect GitHub through a secure authorization flow; store tokens only in protected server-side secrets/storage.
- [ ] Allow selecting an authorized repository and branch for a project.
- [ ] Implement explicit commit/push with change summary and diff review.
- [ ] Show sync state, commit history, and actionable conflict handling.
- [ ] Connect Vercel deployment using a server-side integration and least-privilege credentials.
- [ ] Support preview deployment and production deployment as separate actions with confirmation.
- [ ] Display deployment status, URL, build logs, and failure diagnostics.
- [ ] Verify that deployment configuration does not expose secrets or overwrite unrelated repositories/branches.

### P1 — Authentication, authorization, and backend integration
- [ ] Verify email OTP/magic-link and Google OAuth end-to-end using real configured provider credentials.
- [ ] Enforce project ownership and role permissions on every project, file, AI, GitHub, and deployment operation.
- [ ] Verify Supabase RLS, RPC, and Edge Function authorization for all workspace operations.
- [ ] Add rate limits, request-size limits, usage metering, and provider error handling for AI requests.
- [ ] Add audit events for project changes, AI-applied edits, GitHub writes, and deployments.
- [ ] Confirm secrets, service-role credentials, and private project data never enter public client assets or logs.

### P0 — Quality gates and release acceptance
- [ ] Add unit tests for file operations, project state, change-set validation, and rollback.
- [ ] Add integration tests for AI request handling, persistence, authorization, and preview lifecycle.
- [ ] Add end-to-end tests for create project → prompt AI → review changes → apply → preview → save → reload.
- [ ] Add end-to-end tests for unauthorized project access and destructive-operation rejection.
- [ ] Run production build, TypeScript checks, lint/tests, dependency/security checks, and public-bundle secret scan.
- [ ] Perform desktop, tablet, and mobile acceptance in Arabic RTL and English LTR.
- [ ] Verify accessibility basics: focus order, labels, contrast, keyboard operation, and reduced-motion behavior.
- [ ] Record evidence and workflow run IDs for each release gate; do not mark a task PASS based only on source presence.
- [ ] Keep full Production certification BLOCKED until all critical auth, RLS, data-integrity, backup/restore, and disaster-recovery gates are independently verified.

### Definition of done
- [ ] A user can create/open a project, describe a change in natural language, review a proposed multi-file change, apply or reject it, and see the resulting app in a live preview.
- [ ] Project files, conversations, and versions persist securely and are restored after reload.
- [ ] GitHub sync and Vercel deployment work only for explicitly authorized targets and provide verifiable status.
- [ ] The complete flow passes automated tests and documented human acceptance on desktop and mobile.
- [ ] The workspace is visually and behaviorally comparable to the Google AI Studio Build workflow without claiming proprietary implementation parity.


## Production API source baseline — 2026-12-03

- `PASS — SOURCE RECOVERED / TRACKED IN REVIEW BRANCH`: read back active Supabase Production Edge Function `api` version 19 and preserved its `index.ts` unchanged at `supabase/functions/api/index.ts`.
- `PASS — PROVENANCE RECORDED`: added `supabase/functions/api/PRODUCTION_BASELINE.md` with project/function/version/entrypoint and Supabase-reported deployment artifact SHA-256. The reported artifact hash is not claimed to be a locally recomputed hash of the individual source file.
- `NO PRODUCTION MUTATION`: no Edge Function deployment, SQL, RLS, Auth, payment, order, wallet, or business data was changed.
- `P0 / NEXT`: implement shared tenant + business + branch authorization from this baseline, retain token validation, keep customer catalog access separate, and test all positive/negative scope cases.
- `P0 / NEXT`: inspect grants and full definitions of `create_order_backend` and `confirm_cash_payment` before operational certification.
- `SUPERSEDED — 2026-12-03`: API v19 was the recovered immutable baseline. After route-level tenant/business/branch authorization and registry-only platform-root hardening passed source CI, API v20 was deployed to Production. Runtime HTTP smoke tests still need external confirmation.


## API authorization test foundation — 2026-12-03

- `IMPLEMENTED IN REVIEW BRANCH`: added isolated resource-scope predicates for authenticated user, tenant, business, branch, active membership, operational order reads, provider isolation, payment intent access, and cash confirmation.
- `IMPLEMENTED IN REVIEW BRANCH`: platform-root access is accepted only when the trusted `mnty_can_platform_admin` RPC result is literal `true`; role strings alone are not accepted.
- `TESTS ADDED`: own business/branch access, same-tenant/different-business denial, cross-branch denial, cross-tenant denial, inactive/revoked denial, customer order privacy, provider isolation, payment permissions, and registry fail-closed behavior.
- `CI UPDATED`: run the Node authorization suite and Deno type-check the recovered API baseline on every source-verification PR.
- `NOT YET INTEGRATED`: the helper is isolated from Production API route handlers. Do not describe the live API authorization gaps as fixed until each route uses it and integration tests pass.


## Production API route integration — 2026-12-03

- `IMPLEMENTED IN REVIEW BRANCH`: API order reads now require order ownership, trusted platform-root membership, or an ACTIVE operational membership scoped to the exact tenant/business/branch. Service providers are branch/business isolated.
- `IMPLEMENTED IN REVIEW BRANCH`: payment intent create/read and cash confirmation now resolve the linked order and apply the same business/branch scope before access or service-role payment RPC execution.
- `IMPLEMENTED IN REVIEW BRANCH`: operational catalog API requires business/branch-scoped membership; a customer-only membership no longer authorizes the internal catalog API. Public catalog discovery remains on the dedicated public catalog/directory functions.
- `IMPLEMENTED IN REVIEW BRANCH`: `create_order_backend` now receives the authenticated user JWT through the user-scoped client, preserving its `auth.uid() = p_customer_id` security invariant.
- `PLATFORM ROOT GATE`: use `mnty_platform_admin_list_custom_roles()`, which explicitly checks `private.platform_admins`; do not rely on `mnty_can_platform_admin()` because it delegates to the broader `mnty_can('admin')` role/permission engine.
- `DEPLOYED TO PRODUCTION — 2026-12-03`: the integrated API source is now deployed as Edge Function `api` version 20 after CI passed. `verify_jwt=false` is retained from the existing function configuration because the handler performs its own Bearer token validation with `auth.getUser`; this is not a claim that the gateway enforces JWT validation.


- `CI FIX`: Deno strict type-check flagged inference of `branchId` as null and empty membership arrays as `never[]`; the helper now has an explicit JSDoc contract and the API request context explicitly types the Supabase membership result.


## Dedicated platform-root authorization RPC — 2026-12-03

- `IMPLEMENTED IN REVIEW BRANCH`: added migration `20261203153000_platform_admin_registry_boolean_guard.sql` defining `public.mnty_is_registered_platform_admin()`.
- The function checks only `private.platform_admins` for `auth.uid()`, rejects missing/anonymous identities, uses `SECURITY DEFINER` with an empty search path, revokes PUBLIC/anon execution, and grants authenticated execution.
- API candidate now calls this boolean RPC and accepts literal `true` only.
- Added static migration contract tests for source-of-authority, search_path, and execute grants.
- `PRODUCTION STATUS UPDATE — 2026-12-03`: both registry migrations are now applied to Production in order: `20261203153000_platform_admin_registry_boolean_guard.sql`, then `20261203195000_platform_admin_helper_registry_only.sql`. The registered platform owner was verified against the designated owner account before applying; the registry record and active SUPER_ADMIN membership were preserved.
- `LIVE VERIFICATION`: registered platform owner returns `true` from both registry RPC and legacy compatibility helper; missing/anonymous identity returns `false`; anon EXECUTE is revoked and authenticated EXECUTE is granted; helper uses an empty search_path and delegates only to the registry RPC.
- `NEGATIVE ROLE TEST`: DEMO rollback-safe test confirmed an unregistered tenant OWNER is denied, a temporarily registered actor is allowed, and removing that registry row denies again. Production currently has no separate non-registry active OWNER/ADMIN actor (all five active OWNER/ADMIN/SUPER_ADMIN memberships belong to the registered platform admin), so do not claim that a distinct negative production actor was tested.
- `RELEASE ORDER`: database registry guard is now live. Do not deploy the integrated API Edge Function candidate until its route-by-route authorization tests, token validation, and read/write scope checks pass against this hardened helper. Production API v19 remains unchanged until that separate release gate is approved.


## Production API v20 release record — 2026-12-03

- `DEPLOYED`: Supabase Production Edge Function `api` is ACTIVE at version 20; deployment returned a new artifact SHA-256 and the existing `verify_jwt=false` setting was retained.
- `SOURCE`: deployed only tracked `supabase/functions/api/index.ts` and `authorization.mjs` from `main`; the immutable v19 baseline remains preserved separately.
- `AUTHORIZATION`: routes now use explicit authenticated user identity, registry-only platform-root RPC, and resource-specific tenant/business/branch membership checks for catalog, orders, payment-intent access, and cash confirmation.
- `DATABASE`: registry guard migrations are applied in Production; registered admin positive check passed; missing/anonymous identity returned false; anon EXECUTE is revoked; authenticated EXECUTE is granted.
- `CI`: source-verification and API candidate Deno type-check/authorization/route-contract tests passed in the merged PR #98 workflow.
- `RUNTIME SMOKE — PENDING`: external HTTP health/unauthenticated-route checks could not be executed from the current environment; complete these before marking the API release fully accepted.
- `NOT CERTIFIED`: do not mark the whole platform Production-ready. Remaining release gates include live authenticated negative tests with a separate non-registry tenant admin, route-by-route browser/API acceptance, Auth/OTP/OAuth end-to-end checks, RLS review, backups/restore, monitoring, and disaster recovery.


## Studio frontend progress — 2026-12-03

- `MERGED — PR #99`: improved the frontend workspace only; no backend or Supabase changes were included.
- `MOBILE WORKSPACE NAVIGATION`: added separate mobile views for Files, Workspace, and Assistant instead of stacking all three panels. Selecting a file from the explorer now opens the editor pane on mobile.
- `PREVIEW UX`: added a full-screen preview control with Escape-to-close and accessible labels; retained the sandboxed iframe boundary.
- `FILE EXPLORER`: converted the flat file list into a collapsible folder tree while preserving bounded search and the public read-only GitHub source boundary.
- `EDITOR`: added multiple open-file tabs with close/switch actions, plus synchronized line numbers and scroll state. Drafts remain browser-local; GitHub source remains read-only.
- `VALIDATION`: latest-head source verification and frontend build succeeded before merge. Main Pages publication is tracked by its GitHub Actions run; do not claim production UI deployment until that run succeeds.
- `STILL OPEN — FRONTEND FIRST`: project selector/new local project workflow, per-project chat history, project-level file create/rename/move/delete (local workspace only until persistence exists), syntax highlighting/basic formatting, resizable desktop panels, split editor/preview, and runtime/build diagnostics. Keep all these UI-only until the frontend phase is approved as complete.
- `NOT STARTED IN THIS PHASE`: new backend integration, database persistence, GitHub write access, AI service activation, or deployment mutations.



## Additional Studio frontend increments — 2026-12-03

- `MERGED — PR #100`: added browser-local Studio conversation history, new conversation creation, restoring recent conversations, and titles derived from the first user prompt. History is capped to 20 conversations and bounded localStorage payload sizes. No server-side sync or cross-device persistence is claimed.
- `MERGED — PR #101`: added desktop resizable file and assistant panels with bounded widths, pointer dragging, keyboard arrow resizing, and accessible vertical separators. Mobile pane switching is unchanged.
- `VALIDATION`: both PRs passed exact-head source verification and frontend build before merge. PR #100 main Pages build/deploy run `47193527207` / `47193528704` completed successfully for SHA `3801fd4`. PR #101 has just merged as `e95f6ae`; its main Pages build/deploy must be verified separately.
- `NEXT FRONTEND SLICES`: conversation rename/delete/search; local project selector and recent-project UI with explicit local-only state; synchronized local project drafts; split editor/preview layout; syntax highlighting and basic formatting; diagnostics panel; improve tablet/RTL/LTR keyboard and accessibility review.
- `BOUNDARY`: do not add project persistence, GitHub writes, AI activation, or database features in this frontend-first phase.



## Studio local interaction polish — 2026-12-03

- `MERGED — PR #102`: local conversation search, inline rename, two-step delete confirmation, browser-persisted panel widths, and a lower bounded conversation-storage payload.
- `VALIDATION`: exact-head source verification and frontend build both passed before merge. PR #102 merge commit: `38dad421`.
- `LOCAL-ONLY`: chat history and panel widths remain in browser localStorage. Deletion affects only local history; no server conversation records are created.
- `NEXT UI PRIORITIES`: split editor/preview mode; syntax highlighting and safe basic formatting; runtime/build diagnostics; tablet/mobile and RTL/LTR keyboard/accessibility acceptance.
- `BACKEND EXCLUDED FROM THIS PHASE`: do not enable Gemini, server-side persistence, GitHub writes, Supabase project storage, or deployment automation until frontend-first acceptance is complete.


## Studio local project management — 2026-12-03

- `MERGED — PR #103`: browser-local project selector, new project creation, project rename, and a starter Arabic RTL HTML file.
- `FILE OPERATIONS`: create, edit/save, rename, move, and delete files inside the selected local project. GitHub repository browsing remains read-only and separate from local project files.
- `LOCAL SAFETY BOUNDS`: maximum 12 projects, 100 files per project, 180,000 characters per file, 700,000 characters across stored projects; path validation rejects traversal, absolute paths, backslashes, environment files, secrets, build output, and dependency folders.
- `PERSISTENCE BOUNDARY`: project metadata and files are saved only in this browser's localStorage. This is not server persistence, not shared across devices, and does not write to GitHub or Supabase.
- `TESTS`: added `test:ai-studio-local-projects` with five lifecycle/storage/path-validation tests; all passed in source-verification run `47198677529`. Existing AI Studio workspace verification passed, TypeScript passed, and production frontend build passed.
- `MERGE`: PR #103 merged as `2dd7672b7e6de906c6886b5ed4575b1b253ef4ce`.
- `NEXT FRONTEND SLICE`: implement split editor/preview, safe basic formatting, actionable diagnostics, then complete responsive RTL/LTR keyboard/accessibility acceptance.
- `BACKEND EXCLUDED`: Gemini activation, server persistence, GitHub writes, Supabase project storage, and deployment automation remain disabled until frontend-first acceptance is complete.


## Studio syntax-highlighted editor — 2026-12-03

- `MERGED — PR #104`: replaced the plain-text editor surface with a lightweight syntax-highlighted editor for HTML/XML, JavaScript/TypeScript, CSS, and JSON.
- `EDITOR BEHAVIOR`: retained the controlled textarea as the keyboard/editing and accessibility surface; the rendered syntax layer follows vertical and horizontal scroll and preserves the existing line-number synchronization.
- `OUTPUT SAFETY`: source content is HTML-escaped before highlighted spans are generated. No project source is inserted as raw HTML; no eval, iframe, or code execution was added.
- `TESTS`: five syntax-engine tests cover language detection, token highlighting, HTML attribute/tag coloring, hostile markup escaping, and plain-text escaping. Test command `npm run test:ai-studio-syntax`.
- `VALIDATION`: PR #104 source-verification run `47199442420` passed, including syntax tests, TypeScript, and production frontend build. PR Pages build `47199442472` passed. Merge commit: `785311a41200aae52e9ad899e068124018852690`.
- `NEXT UI SLICE`: safe basic formatting (starting with JSON/HTML), actionable preview/build diagnostics, and final tablet/mobile RTL/LTR keyboard/accessibility acceptance.
- `BACKEND EXCLUDED`: Gemini, cloud project persistence, GitHub write access, Supabase project storage, and deployment automation remain off in this frontend-first phase.


## Studio split editor and preview — 2026-12-03

- `MERGED — PR #105`: added a dedicated split workspace mode with the syntax-highlighted editor beside the sandboxed HTML preview.
- `WORKSPACE MODES`: users can switch among preview-only, editor-only, split, and change-review surfaces.
- `PREVIEW SAFETY`: split preview reuses the existing restrictive sandbox (`allow-scripts` only; no same-origin permission), is tied to the currently selected HTML file, and does not execute TypeScript or external packages.
- `STALE PREVIEW GUARD`: when the draft changes after the last preview run, the split view visibly marks the preview as stale until the user runs it again.
- `RESPONSIVE PREVIEW`: the existing desktop/tablet/mobile width preset is applied to the split preview pane; on narrow screens the editor and preview stack vertically.
- `VALIDATION`: PR #105 source-verification run `47199980920` and Pages build run `47199981008` both passed, including TypeScript and production frontend build. Merge commit: `1a72b96f00ea3ffea424e5845083a2dd8b1691e9`.
- `NEXT`: richer visual build feedback and final mobile/tablet RTL/LTR keyboard/accessibility acceptance.
- `BACKEND EXCLUDED`: no changes to Supabase, Edge Functions, Gemini activation, cloud persistence, GitHub writes, or deployment automation.


## Studio safe JSON formatting — 2026-12-03

- `MERGED — PR #106`: added a `تنسيق JSON` action to editor-only and split views when the selected file is JSON.
- `SAFE BEHAVIOR`: parses before formatting; invalid JSON, unsupported file types, and files over 180,000 characters are rejected without changing the draft. Existing trailing newline behavior is preserved.
- `LOCAL-ONLY`: formatting updates the browser-local draft. Local project files still require the existing explicit `حفظ المشروع` action; public GitHub source files remain read-only.
- `TESTS`: syntax suite now covers JSON indentation, newline preservation, invalid JSON, and unsupported language cases. `npm run test:ai-studio-syntax` passed in source-verification run `47200667967`.
- `VALIDATION`: PR #106 source verification and Pages build both passed; TypeScript and production frontend build passed. Merge commit: `77b12378fe1f6432f0a16b56be09f682580d78db`.
- `NEXT`: actionable preview/runtime diagnostics, conservative HTML formatting, and final mobile/tablet RTL/LTR acceptance.
- `BACKEND EXCLUDED`: no Gemini activation, server persistence, Supabase project storage, GitHub write access, or deployment automation added.


## Studio sandbox runtime diagnostics — 2026-12-03

- `MERGED — PR #107`: added runtime error and unhandled promise rejection reporting for HTML preview documents.
- `MESSAGE BOUNDARY`: each preview run gets a fresh token. The parent accepts diagnostic events only from the currently mounted preview iframe and only when the channel and token match.
- `BOUNDS`: retains at most 20 diagnostics, displays the latest five, and caps each message at 500 characters. Diagnostic text is rendered as text, never as HTML.
- `SANDBOX PRESERVED`: no same-origin permission was added; the preview still uses `sandbox="allow-scripts"`, CSP network restrictions, and external-script removal.
- `UI`: diagnostics panel appears in preview-only and split modes; line and column are shown when the browser provides them.
- `TESTS`: engine test confirms the token-bound message bridge is injected only when a per-run token is supplied. PR #107 source-verification run `47201252712` and Pages build run `47201252529` passed; TypeScript and production frontend build passed.
- `MERGE`: `a8096983a4e3a0314c9a9114c18d0c8f6c59efb3`.
- `NEXT`: conservative HTML formatting, richer visual build feedback, and final mobile/tablet RTL/LTR keyboard/accessibility acceptance.
- `BACKEND EXCLUDED`: no Supabase, Gemini activation, server persistence, GitHub writes, or deployment automation changes.


## Studio local draft recovery — 2026-12-03

- `MERGED — PR #109`: unsaved local-project file drafts are restored when reopening files and survive switching files, changing projects, and browser reload.
- `FILE LIFECYCLE`: draft keys transfer during rename/move and are cleared after explicit project save or confirmed deletion.
- `STORAGE BOUNDS`: each draft is limited to 180,000 characters and all browser-local drafts together are limited to 400,000 characters.
- `VALIDATION`: source-verification run `47202104853` and Pages build run `47202104849` passed, including TypeScript and production frontend build.
- `MERGE`: `f43f82045a3b5aeaf83dd3a65246948637849bc3`.

## Studio conservative HTML formatting — 2026-12-03

- `MERGED — PR #110`: formatter supports JSON and structurally simple HTML/HTM.
- `HTML SAFETY`: only tag-only lines are reindented; text-bearing lines remain byte-for-byte unchanged. CRLF/LF convention is retained.
- `REJECTED INPUT`: malformed tag nesting, oversized files, and documents containing script/style/pre/textarea are rejected without modifying the draft.
- `TESTS`: covers HTML indentation, text preservation, CRLF, void elements, malformed nesting, sensitive elements, and file-size limits.
- `VALIDATION`: source-verification run `47202142307` and Pages build run `47202142329` passed; TypeScript and production frontend build passed.
- `MERGE`: `984a479fe38d7c37ee65f937a1a6a6dcccae3cc9`.
- `UI LABEL`: editor and split view now label the action correctly as `تنسيق JSON` or `تنسيق HTML` based on the selected file. PR #111 passed source verification, TypeScript, production frontend build, and Pages build; merge commit `3dc6ad930d47cb922baa665c5efa82469ba359c7`.


## Studio local project library — 2026-12-03

- `MERGED — PR #112`: duplicate, export, import, and delete browser-local projects.
- `DRAFT INTEGRITY`: duplicate/export collect current local drafts, so unsaved work is included. Import validates archive format/version, project name, file count, file sizes, total archive size, and every file path before storing.
- `ISOLATION`: project deletion clears that project's local draft keys. All operations remain browser-local and do not alter GitHub repositories or Supabase.
- `VALIDATION`: source verification `47203508826` and Pages build `47203508893` passed, including project lifecycle tests, TypeScript, and production frontend build.
- `MERGE`: `0fa7f9a9f398d5052b589a1437724fe7c47df312`.

## Studio keyboard workflow — 2026-12-03

- `MERGED — PR #114`: Ctrl/⌘ + S saves a local project file or a browser-local draft for a GitHub reference file. It never pushes to GitHub.
- `Ctrl/⌘ + Shift + F`: runs the supported JSON/HTML formatter.
- `UI`: save buttons are available in editor-only and split modes for both local project files and GitHub reference drafts.
- `ACCESSIBILITY`: shortcut hints, `aria-keyshortcuts`, and live save-status feedback are included in editor-only and split views.
- `VALIDATION`: source verification `47204269279` and Pages build `47204269129` passed; TypeScript and production frontend build passed.
- `MERGE`: `ef4427d36cd102eb299e424d859b60ab523dba15`.
- `NEXT`: final mobile/tablet RTL/LTR keyboard, accessibility, and real-device acceptance.
- `BACKEND EXCLUDED`: no backend, Supabase, Gemini, cloud persistence, GitHub writes, or deployment automation changes.

## 2026-12-03 — P2 public directory geolocation candidate

- `IMPLEMENTED IN REVIEW BRANCH`: the canonical public Pages directory now requests browser location only after the visitor selects `قريب مني`, sorts published activities by nearest consented branch coordinates, and displays approximate distance.
- `PRIVACY`: branch coordinates are returned only when both public-contact opt-in and verified consent-audit flags are true; the client independently enforces the same gate. Coordinates stay in page memory and are never sent to the Edge Function or persisted.
- `DEFAULT`: Egypt-wide directory browsing remains the default. Nearby mode has no arbitrary radius and excludes only listings without consented valid coordinates. Permission denial and timeout preserve ordinary browsing.
- `TESTS ADDED`: consent-gated coordinate mapping, invalid/missing coordinate behavior, Haversine distance and nearest-first ordering.
- `LIVE DATA LIMIT`: read-only Production aggregate found 10 active branches, 0 with stored latitude/longitude, and 0 with both public-contact consent flags. Nearby mode therefore has no eligible live results until owners provide branch coordinates and verify public-location consent; Egypt-wide search remains unaffected.
- `NOT DEPLOYED`: source-only candidate pending exact-head CI and review. No Production Edge Function, database, Auth, RLS, or live data was changed.

## 2026-12-03 — P2 public Activity → Specialty filter candidate

- `IMPLEMENTED IN REVIEW BRANCH`: the canonical public directory now reads the existing server-published activity classification and specialty fields and presents the filter hierarchy as Activity first, then Specialty.
- `SEARCH`: specialty values are included in public search text; changing the selected activity resets the specialty filter.
- `DATA BOUNDARY`: uses only fields already whitelisted by the read-only public directory Edge Function. No database, Auth, RLS, Edge Function, or business data changes.
- `TESTS ADDED`: verifies classification/specialty mapping and specialty search indexing.
- `NOT DEPLOYED`: source-only candidate pending exact-head CI and review.
- `CONSOLIDATION`: PR #120 was closed as superseded; PR #121 is the single main-targeted P2 candidate containing its consent-gated nearby-search changes.
## 2026-12-03 — P2 shareable activity detail pages

- `IMPLEMENTED IN REVIEW BRANCH`: direct `?activity=<slug-or-id>` links now render a dedicated activity detail view with the activity heading, description, full expanded catalog/contact section, and a return-to-directory link.
- `NOT FOUND`: unpublished, removed, or unknown activity identifiers fail closed with a clear unavailable page.
- `NO NEW DATA SOURCE`: uses the same read-only public directory response and existing share-link format; no database or backend change.
- `SUPERSEDED BY LATER CHECKPOINT`: dedicated company/branch pages and branch-specific public catalog selection are implemented in the following P2 branch-page checkpoint.

## 2026-12-03 — P2 company and branch-specific public pages

- `IMPLEMENTED IN REVIEW BRANCH`: activity detail links can now select a specific active branch through `?activity=<slug-or-id>&branch_id=<branch-id>`.
- `SERVER VALIDATION`: the Edge Function resolves the requested branch only from the active branches already scoped to the requested business; an unrelated or inactive branch ID fails closed.
- `BRANCH CATALOG`: catalog items and public prices are loaded using the selected branch ID, while shared business-wide items remain available through the existing null-branch scope.
- `PRIVACY`: branch address, phone, WhatsApp, map URL and coordinates are returned only through the existing explicit public-contact consent and verified audit gate.
- `TESTS ADDED`: requested-branch ownership selection, branch-specific URL construction, and branch contact consent filtering.
- `NOT DEPLOYED`: source-only candidate pending exact-head CI and separately approved production release.

## Latest verified P2 release checkpoint — 2026-12-04

- `MERGED TO MAIN — PR #121`: consent-gated nearby sorting, Activity → Specialty filtering, shareable activity/company detail pages, and branch-specific catalog detail. Merge commit: `7d0d8a6f77520f904f0c8d9e5a3e79fe29f01689`; parent: `21f5a502532bff71add599228373cb809395a281`.
- `DEPLOYED — PRODUCTION EDGE FUNCTION`: `public-catalog-directory` is now version `26`, status ACTIVE, `verify_jwt=false` retained for the existing public read-only GET contract. The seven deployed files were read back and compared byte-for-byte with the merged `main` tree.
- `DEPLOYED — GITHUB PAGES`: main build/deploy run `47216241521` passed, including TypeScript, build, public-directory privacy tests, demo-fixture exclusion, canonical URL smoke test, and deployment fallback smoke test.
- `LIVE DIRECTORY SMOKE TIMING`: that run reported `OPTIONS=200`, `GET=200`, exact canonical CORS, 10 businesses, 47 public items, 12 public prices, and zero fully consented contact profiles. Its smoke-test timestamp preceded the v26 Edge Function deployment by about 47 seconds; it proves the prior v25 contract, not the v26 runtime. A new main Pages run triggered by this checkpoint must re-test the deployed v26 contract before runtime acceptance is marked complete.
- `LIVE DATA LIMIT`: current Production read-only aggregate: 10 active branches, 0 with latitude/longitude. Nearby mode therefore returns no eligible branches until owners record coordinates and explicitly enable public contact with the verified consent audit. Egypt-wide directory browsing remains the default.
- `NO DATABASE MUTATION`: no migration, SQL, row, RLS, Auth setting, permission, secret, payment, or business data was changed during this P2 deployment.
- `SUPERSEDED BY 2026-12-04 OWNER GPS RELEASE`: owner-facing branch coordinate capture/update and branch-specific live smoke are now merged, deployed and verified. Live data capture remains open: 0/10 active branches currently have stored coordinates.

## P2 branch GPS owner-management release — 2026-12-04

- `MERGED`: PR #131 merged to `main` at `5383e8e558a4f21807f460c8a56d97cd03e4c3c9`. Exact-head source verification and Pages PR build passed.
- `DEPLOYED`: authenticated `business-branch-admin` Edge Function v8 ACTIVE with `verify_jwt=true`. Deployed `index.ts` and `authorization.mjs` were read back and matched the merged `main` source exactly.
- `OWNER GPS EDITOR`: captures browser location only after an explicit button click, allows manual coordinate entry, validates latitude/longitude on both client and server, checks exact tenant/business/active-branch scope, requires an active business-wide OWNER/BUSINESS_OWNER/ADMIN (or tenant-wide OWNER within that tenant), denies branch-scoped and non-owner roles, and records audit entries. Concurrent edits use compare-and-swap. If audit insertion fails, the handler attempts a conditional rollback.
- `CONSENT`: saving coordinates does not itself publish them. The public directory still exposes coordinates only when both public-contact opt-in and the verified consent-audit flag are true.
- `LIVE DATA`: Production has 10 active branches and 0 stored coordinates. No coordinates were invented or written automatically. Nearby search will return results progressively as each branch owner records the real branch location and completes the required public-consent process.
- `NO BUSINESS DATA MUTATION BY RELEASE`: no branch coordinates were modified by the release/deployment process.


## Final P2 Pages and runtime confirmation — 2026-12-04

- `PAGES DEPLOYED`: main deployment run `47220190250` for commit `3a03af554f48c53e0472bb5200c736d86f7d2e14` succeeded. The deployed canonical URL returned HTTP 200 and the unknown project path returned HTTP 404.
- `OWNER GPS UI ENABLED`: `VITE_BRANCH_LOCATION_EDIT_ENABLED=true` was enabled only after `business-branch-admin` v8 was confirmed ACTIVE with `verify_jwt=true`.
- `PUBLIC DIRECTORY LIVE CONTRACT`: the same Pages build reported branch detail PASS, foreign-branch rejection PASS, OPTIONS=200, GET=200, exact canonical CORS, 10 businesses, 47 public items and 12 explicitly public prices.
- `DATA REMAINS OWNER-SUPPLIED`: 10 active branches, 0 coordinates. GPS nearby ranking will return progressively as owners save actual branch locations and have public-contact consent/audit enabled.
