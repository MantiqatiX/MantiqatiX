## Current verified execution snapshot — 2026-12-03

- `main` is the production source branch. PRs #75 (private-registry boolean RPC migration), #76 (business/branch-scoped order creation), #77 (production audit/reference material), #84 (AI Studio workspace shell and verified-only platform-root status), and #86 (active membership workspace selector) are merged.
- Frontend deployment run `47155775446` completed successfully after PR #86. Build, TypeScript, source-safety, Supabase membership normalization/workspace-selection tests, AI Studio boundary, public-directory privacy, bundle fixture-exclusion, canonical URL HTTP 200, and deployed 404 smoke checks passed. Site: https://mantiqatix.github.io/mantiqatiX/.
- Production Supabase project ref is `moyhiluyhjsujhwlyeuu` (MANTIQATIX FINAL), status ACTIVE_HEALTHY. Production migration history contains 326 entries.
- `mnty_active_membership(NULL,NULL,NULL)` is verified to return the authenticated user's active memberships; `anon` cannot execute it and `authenticated` can. PR #86 now lists and selects a membership in the UI. The selected membership is only session/UI context: it does not grant a role, permission, or server-side access, and is not persisted across reloads.
- Supabase Auth records a separate `supabasePlatformAdminVerified` flag only when the deployed `mnty_platform_admin_list_custom_roles()` RPC returns a successful JSON array. The application role remains `guest`; the full admin dashboard remains closed because its operations and data are not yet Supabase-authoritative.
- The AI Studio workspace source is in `main`, but `VITE_AI_STUDIO_ENABLED=false`; the production Gemini workspace is not active. Drafts remain browser-local, preview is standalone HTML only, and no GitHub commit/deploy automation exists.
- Live Edge Functions remain `api` v19 (`verify_jwt=false`, with Bearer validation in source) and `ai-studio-assist` v1 (`verify_jwt=true`). No Production Edge Function was replaced.
- The repository tracks `20261203153000_platform_admin_registry_boolean_guard`, but it is NOT present in live migration history; `mnty_is_registered_platform_admin()` is absent in Production. The separate API candidate that calls this RPC must not be deployed before the migration is reviewed and applied.
- A separate P0 authorization gap remains: `mnty_can_platform_admin()` still delegates to the generic permission engine and is referenced by four platform-global SECURITY DEFINER operations. The new boolean RPC does not fix those callers; they require a dedicated reviewed migration and positive/negative tests.
- Security Advisor reports 68 authenticated-executable SECURITY DEFINER functions, one anon-executable SECURITY DEFINER ad-delivery function, and disabled leaked-password protection. A read-only policy check found no anon/PUBLIC INSERT, UPDATE, DELETE, or permissive ALL policies in the public schema. The anonymous-policy warnings include public-read and explicit-deny policies; zero critical Security Advisor issues were returned.
- `New-production-code` remains independent reusable reference material only. No SaaS starter migrations or runtime were imported into MantiqatiX Production. No Supabase SQL, Auth/RLS/GRANT setting, secret, payment, wallet, order, or user record was changed in this session.

### Next execution order

1. **P0:** harden `mnty_can_platform_admin()` and its four platform-global SECURITY DEFINER callers using a new, reviewed migration; test tenant-admin denial and registered-platform-admin success.
2. **P0 / approval-gated:** review and apply `20261203153000_platform_admin_registry_boolean_guard` to Production; verify function ownership, `search_path`, grants, anon denial, authenticated positive/negative behavior, and migration ledger reconciliation.
3. **P0 / approval-gated:** deploy the resource-scoped API candidate only after its migration dependencies are live; verify cross-tenant/business/branch positive and negative cases with authenticated accounts.
4. **P0 / approval-gated:** deploy the strict-registry `ai-studio-assist` candidate while preserving `verify_jwt=true`; run authenticated Gemini smoke tests before enabling the frontend flag.
5. **P1:** bind the selected membership to server-validated business/branch API scopes for every operation; selection remains UI context until then.
6. **P1/P2:** replace seed/localStorage-backed production business/order/catalog state with Supabase-authoritative reads and writes. Keep localStorage only for UI preferences and bounded drafts.
7. **P4/P5:** connect Super Admin operations, subscriptions, orders, inventory, accounting, commissions, wallets, Paymob, settlements, and webhooks to verified backend contracts.
8. **P6:** complete desktop/mobile E2E, accessibility, performance, backup/restore, disaster-recovery, branch-protection, and final release acceptance.

---
# MantiqatiX production readiness audit — 2026-12-03

## Scope

Read-only audit of the GitHub repository `MantiqatiX/mantiqatiX`, its current source, GitHub Actions results, and the connected Supabase production project. This report distinguishes source-code presence from verified production behavior.

No production SQL, RLS policy, Auth provider setting, Edge Function, user record, order, payment, wallet, or deployment was changed during this audit.

## 1. Repositories and imported reference material

- Target: https://github.com/MantiqatiX/mantiqatiX
- Independent source: https://github.com/MantiqatiX/New-production-code
- Selected MIT-licensed source material has been copied under `docs/reference/new-production-code/` in PR #77.
- The source starter is Next.js 15 / App Router. MantiqatiX is React + Vite with a static GitHub Pages frontend and Supabase Edge Functions.
- Source SQL tests and migrations refer to `organizations`, `organization_members`, `subscriptions`, `invitations`, and other starter-specific tables. They are reference-only and must not be applied to MantiqatiX's production database.

## 2. Deployment/runtime boundary

- The frontend build and GitHub Pages workflow are separate from the legacy Express server.
- `server.ts` explicitly throws `R7_LOCAL_JSON_RUNTIME_NOT_APPROVED` when `NODE_ENV=production`. This intentionally blocks the local JSON/seed-data runtime from serving production traffic.
- GitHub Pages is static hosting. It does not execute the Express `/api/*` handlers.
- `src/context/AppContext.tsx` still initializes substantial application state from seed data and browser `localStorage`, persists it there, and sends writes to legacy `/api/*` routes. These flows are not proven production-persistent on GitHub Pages.
- Some features already use Supabase Auth, direct Supabase reads, or Edge Functions. This is a partial migration, not a completed Supabase-authoritative runtime.

**Required outcome:** each production module must read/write through its designated Supabase table, RPC, or Edge Function, with explicit tenant/business/branch authorization. Browser storage may cache UI preferences or offline drafts, but must not be the authoritative store for production business, order, inventory, finance, or membership records.

## 3. Authentication and membership integration

Verified in source and production schema:

- Login supports Supabase email OTP and Google OAuth.
- After Auth state changes, `AppContext` calls `mnty_active_membership` for tenant `MNTY-PLATFORM`.
- Production `mnty_active_membership(character varying,uuid,character varying)` is `SECURITY DEFINER`, pins `search_path`, filters by `auth.uid()` and active memberships, allows authenticated execution, and denies anon execution.
- The current client stores membership role labels but leaves the application role as `guest`. It does not select and activate a scoped business/branch membership.
- `loginAsCustomer` and `loginAsSubscriber` are intentionally disabled pending Supabase-backed profile/membership integration.
- `loginAsAdmin` still calls the legacy `/api/auth/login` route. That route is not provided by static GitHub Pages hosting.

**Critical gap:** successful OTP/Google authentication currently proves identity, but does not yet provide a fully integrated customer, merchant, or platform-admin workspace in the deployed static app. Do not solve this by trusting a client role string or by mapping a tenant `ADMIN` label to global platform-admin access.

**Required implementation:**
1. Resolve the authenticated user's real membership list from Supabase.
2. Verify platform-root membership through the private platform-admin registry RPC; never infer it from a role label.
3. Provide an explicit active workspace/business/branch selection when multiple memberships exist.
4. Keep customer, tenant operator, and platform administrator scopes distinct.
5. Load profiles and dashboard data from Supabase rather than falling back to the first local demo/customer/subscriber record.
6. Enforce every mutation again in the Edge Function/RPC. UI role state is display/navigation only.

## 4. Production database and migration parity

Read-only counts from the connected production database:

| Measure | Observed |
|---|---:|
| Public tables | 138 |
| Public tables with RLS enabled | 138 |
| RLS-enabled tables with no policy | 10 |
| Policies applying to anon/PUBLIC | 19 |
| Policies applying to authenticated | 485 |
| Recorded Supabase migrations | 326 |

The repository's `supabase/migrations/` currently contains only two files:
- `20261110_mantiqatix_master_production_schema.sql`
- `20261202232634_catalog_price_scope_version_lock.sql`

This is a substantial source/database parity gap. The production database contains its migration ledger and must not be reset or replayed from the two tracked files. Create a reviewed baseline/ledger recovery plan and a disposable staging rebuild path before claiming that the repository can recreate production from zero.

## 5. Security findings

Latest Supabase Security Advisor results observed during this audit:

- 68 `SECURITY DEFINER` functions are executable by `authenticated`.
- One `SECURITY DEFINER` function, `get_mnty_targeted_advertisements(...)`, is executable by `anon`. This may be intentional for public ad delivery, but its inputs, data projection, and row filters require a focused review.
- Ten RLS-enabled tables have no policies. This may intentionally deny all client access; confirm each table's intended access path rather than adding broad policies.
- Advisor warnings also identify anonymous-access policies on several tables. Public catalog/read use cases may be intentional; verify each policy's exact predicate and exposed columns.
- Supabase Auth leaked-password protection is disabled.

These are review findings, not a declaration that every listed function or policy is vulnerable. For each `SECURITY DEFINER` function, inspect the function body, pinned `search_path`, `auth.uid()` checks, object-level scope, parameter validation, and exact EXECUTE grants. Review public policies individually; do not blanket-revoke or blanket-open them.

### Direct PostgREST scope review

The production policies inspected for `businesses`, `branches`, `catalog_items`, and `catalog_item_prices` generally establish active membership in the same tenant; they do not consistently add `business_id` and `branch_id` predicates for branch-scoped roles. The `orders` policies include additional role/customer/provider checks, but most operational scope predicates are still tenant-oriented.

The Edge Function candidate in PR #76 performs additional business/branch checks for its order-creation route. That does not automatically narrow direct PostgREST/RPC access through other policies or functions. Before treating business/branch isolation as complete:
1. Inventory every direct browser `supabase.from(...)` and `rpc(...)` call.
2. Decide which operations must be Edge Function-only and revoke unnecessary direct grants.
3. For intended direct access, add business/branch scope only after defining owner, manager, staff, provider, and customer behavior.
4. Test with two businesses and two branches in the same tenant using separate authenticated users; include direct REST queries, RPC calls, cross-business reads, cross-branch reads, and writes.
5. Keep platform-root authorization dependent on the private registry RPC, never on `SUPER_ADMIN` text in a membership row.

This finding is a scope mismatch requiring tests and review, not a confirmed data disclosure by itself.

## 6. Production API authorization candidate

- Production Supabase Edge Function `api` remains at deployed version 19.
- PR #76 adds resource-scoped authorization for order creation, preserving public customer checkout and requiring tenant/business/branch scope for operational memberships.
- The route verifies that the requested branch is active and belongs to the selected business and tenant before calling `create_order_backend`.
- The database RPC independently binds `p_customer_id` to `auth.uid()`, checks that the business and branch are active/eligible, requires a published public catalog and active provider, and recalculates current prices server-side.
- The RPC currently requires an active membership in the order tenant OR an active `CUSTOMER` membership, matching the candidate's customer-flow behavior.
- PR #76 now passes the 31 authorization tests, Deno/source verification, and frontend build. It remains an open source PR; no Edge Function deployment has occurred.

## 7. Current GitHub work

- PR #76 — order-create tenant/business/branch authorization: open; source verification and build passed after correcting a Deno inferred-type error.
- PR #77 — copied MIT reference material and compatibility guide from New-production-code: open; build passed; deployment job skipped for the pull request.
- Neither PR has been merged to `main`.
- Neither PR changed Supabase production or the deployed Edge Function.

## 8. Next implementation sequence

### P0 — complete authentication/workspace flow
Implement the Supabase-backed workspace selector and profile/business data model. Do not reuse demo/local records as authenticated records. Add tests for customer, owner, staff, tenant admin, and platform-admin separation.

### P0 — finish Supabase-authoritative data paths
Inventory `AppContext` actions that call `/api/*` or persist business data only in localStorage. Migrate modules one at a time to existing Supabase Edge Functions/RPCs and remove production dependencies on the blocked JSON server. Preserve offline drafts only where they have an explicit safe sync contract.

### P0 — controlled API release
Review PR #76, merge only after approval, then separately validate and approve the Edge Function v20 deployment. Verify read-back source and smoke-test protected order creation in staging before production release.

### P1 — migration parity and database security
Recover a complete migration baseline from the production ledger/schema into a clean staging project. Review the 68 authenticated SECURITY DEFINER functions, the anon-executable advertisement RPC, all 10 no-policy tables, public/anon policies, and leaked-password protection.

### P1 — real runtime validation
Run end-to-end staging tests for login, workspace selection, catalog, orders, membership scoping, payments, stock, wallet, and audit logs. Run real HTTP/DB load tests; simulated UI load numbers are not a capacity benchmark.

### P2 — Android and release readiness
Build and test the Android WebView package against the same canonical deployed app, validate deep links, session retention, upload/media behavior, and release signing. File presence alone is not release readiness.

## 9. Release gate

Do not claim full production readiness until all P0 items are complete, critical P1 security/parity items are reviewed, end-to-end staging tests pass, and the release candidate is deployed and smoke-tested with an approved rollback path.
