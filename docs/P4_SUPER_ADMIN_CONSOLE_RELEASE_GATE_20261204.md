# P4 Super Admin Console — Release Gate
Date: 2026-12-04
Repository: `MantiqatiX/mantiqatiX`
Pull request: #157 — registry-gated Super Admin console

## Current verified state

- Production Supabase project is `moyhiluyhjsujhwlyeuu`, status `ACTIVE_HEALTHY`, Postgres 17.6.
- Production migration ledger reports 328 entries. This is a ledger count, not proof that all historical migration source files are present in Git.
- The deployed `public.mnty_platform_admin_list_custom_roles()` RPC is SECURITY DEFINER with an empty search_path. It checks `private.platform_admins.user_id = auth.uid()`, rejects missing/anonymous actors, and returns a JSON array only to registered platform admins. Its current ACL includes `authenticated`; do not replace this check with a tenant role label.
- Production schema inspection found the P4 data surfaces: `businesses`, `user_memberships`, `business_subscriptions`, `legal_documents`, `business_sectors`, `business_categories`, and `audit_logs`. The tables inspected have RLS enabled.
- Live table row counts observed at inspection: 10 businesses, 34 memberships, 0 rows in `business_subscriptions`, 9 legal documents, 27 business sectors, 27 business categories, and 99 audit log rows. These are point-in-time observations, not guarantees.
- `authSession.role` intentionally remains `guest` for Supabase identities. The app stores `supabasePlatformAdminVerified` only after the private-registry RPC succeeds. The old unified dashboard still uses legacy role state and must not be opened by merely changing that role.
- The deployed `catalog-platform-admin` v25 Edge Function currently identifies platform admins from `user_memberships` rows with `SUPER_ADMIN`, `permissions.scope = PLATFORM`, and `full_control = true`; it also contains privileged membership/business mutations. This is not the private registry proof. The new console deliberately does not call it; its authorization and mutation paths require a separate P0 review before reuse.

## PR #157 scope

- Adds a separate `PlatformAdminConsole` route reachable only when the session flag `supabasePlatformAdminVerified === true`.
- Integrates the verified entry button and session listener into `PublicDirectoryLanding`, the actual GitHub Pages entrypoint (`src/public-pages.tsx`), rather than relying only on the legacy `App.tsx` application.
- Adds `platform-admin-console` Edge Function source with a fresh private-registry RPC check on every request.
- Provides overview, business list, user/membership list, business subscription list, legal-document list, taxonomy list, and a 30-day audit event list.
- Adds business rename, deactivate and restore actions through the existing `mnty_platform_admin_manage_business` SECURITY DEFINER RPC. The RPC independently verifies the private platform-admin registry and writes an audit event; before dispatch, the Edge Function also resolves the target business inside the explicit tenant allowlist. The Edge Function does not directly mutate tables.
- Membership writes remain disabled: Production `user_memberships.id` is `varchar` and includes legacy values such as `AUTO-BIZ-OWNER-…`, while the existing `mnty_platform_admin_manage_membership` RPC accepts `uuid`. A text-safe replacement proposal is now recorded at `supabase/proposals/20261204_mnty_platform_admin_manage_membership_text.sql`, with static contract tests. It is not a migration and has not been applied. It requires migration-history reconciliation, isolated positive/negative tests and review before conversion into a migration.
- Subscription, legal-content and taxonomy mutation remains disabled because no verified platform-root write RPC was confirmed for those surfaces.
- Commission-rule mutation also remains disabled: the existing `mnty_commission_rule_drafts` RPC authorizes through membership `SUPER_ADMIN`/tenant-role labels rather than the private platform-admin registry. It requires a dedicated registry-gated contract before use by this console.
- Requires an explicit `PLATFORM_ADMIN_TENANT_ALLOWLIST` Edge Function secret; it fails closed when the allowlist is absent, invalid or contains a test tenant. It also adds streaming 8 KiB request-byte bounds before JSON parsing, requires JSON content type, rejects invalid UTF-8, bounds page inputs, uses no-store responses and an origin allowlist, limits data projections, and returns allowlisted error codes instead of raw backend messages.
- Keeps legacy merchant/admin state and mutation handlers separate.
- Adds no database migration and performs no writes to production data. The new business RPC path is source-only and not deployed.

## Release boundary

- PR #157 is a draft and is not merged.
- The new Edge Function is source-only and is not deployed to Production or DEMO. Before isolated deployment, configure the tenant allowlist secret with only explicitly approved tenant IDs; do not derive this list from browser input or a name heuristic.
- DEMO read-only inspection confirms the registry and business-management RPC signatures plus the P4 tables are present, and its only tenant is `MNTY-PLATFORM` with `synthetic_data_only=true`; however, `private.platform_admins` currently has zero rows in DEMO. No positive root test identity exists there, so the function is not deployed to DEMO until a synthetic test identity and cleanup plan are approved.
- The GitHub Pages pull-request workflow is build-only; its deployment job is guarded to run only on non-PR pushes to `main`.
- At the latest check, PR #157 Source Verification was queued. No CI pass is claimed until the exact current head completes.
- No Production SQL, migration, Auth setting, RLS policy, grant, secret, Edge Function, account, business, subscription, payment, wallet, or other record was changed.

## Remaining P4 work

1. Complete and pass exact-head CI, then review the Edge Function and UI against the live schema.
2. Deploy the Edge Function to an isolated test project only after checking schema/RPC parity and test identities; exercise business actions against synthetic businesses only.
3. Verify registered-root positive access and non-root/anonymous negative access, including revocation during an active session.
4. Complete isolated tests for the business lifecycle RPC wrapper. Review the text-ID membership RPC proposal and convert it to a migration only after migration provenance is reconciled; then add separate reviewed contracts for subscriptions, content publishing and taxonomy changes. No browser-direct privileged table writes.
5. Build reporting beyond the initial counts and recent audit projection; verify totals against source queries.
6. Complete browser E2E, accessibility, pagination, empty/error states, and mobile checks.
7. Request explicit production release approval before any production function deployment or mutating operation.

**P4 is not complete.** PR #157 now includes the first audited business lifecycle actions, but the rest of the management modules remain read-only or blocked pending safe server contracts. Orders, inventory, accounting, commissions, wallets, Paymob, settlements, and webhooks remain separate P4/P5 integration work and must not be represented as delivered by this PR.


## Continuation checkpoint — 2026-12-04

- Added a dedicated `docs/p4-super-admin/` module pack: README, architecture, implementation, database, security, testing, production-readiness and changelog.
- Added a shared non-production tenant predicate. It fails closed for explicit `synthetic_data_only`, `is_demo`, `is_test`, `is_preview`, `is_sandbox` flags and for DEV/DEVELOPMENT/TEST/TESTING/QA/UAT/ISOLATION/DEMO/SANDBOX/STAGING/PREVIEW markers in tenant identifiers and environment metadata.
- This closes a concrete DEMO isolation gap: the DEMO project reports the same tenant ID as Production but sets `settings.environment=DEMO` and `settings.synthetic_data_only=true`; the prior heuristic did not inspect those flags.
- Business-ID resolution is now performed only for OVERVIEW and LIST_SUBSCRIPTIONS, not for user/content/taxonomy/audit/business list requests.
- The admin UI now ignores stale tab responses, uses the server total for pagination (important when multiple memberships belong to one user), and exposes membership IDs plus tenant/business/branch scope in the read-only user view.
- Production schema inspection: `user_memberships.id` is varchar; 18 of 34 current IDs are not UUID-shaped. The deployed UUID-based membership RPC is therefore not enabled by this console. The text-ID proposal remains unapplied.
- Production content-scope inspection found all 9 legal documents have NULL tenant_id; the console now includes global NULL-tenant documents plus allowlisted tenant documents, using validated tenant IDs and a tested scope builder.
- Local focused tenant-scope and filter-composition tests: 9/9 passed.
- Source-verification run `47236092245` passed for code commit `f7ff3477820e415404a1c79a90ba9e5556660dfe`, including TypeScript and frontend build. The subsequent global legal-document scope fix is code commit `5ddb4022d5723ca6908c89035c640d858abaf6da`; its exact-code-head source-verification run `47236336131` is queued and must complete before claiming the latest code is CI-verified. Documentation-only commits after that code commit do not change application code.
- The Production tenant was read-only inspected as `MNTY-PLATFORM`, active, with no synthetic-data flag. The DEMO tenant is `MNTY-PLATFORM`, active, `environment=DEMO`, `synthetic_data_only=true`. No production or DEMO writes were performed.


## Latest continuation — 2026-12-04

- Production `legal_documents` inspection found all 9 current rows have `tenant_id IS NULL`; the Edge Function now includes global legal rows alongside explicitly allowlisted tenant rows, with a validated tenant-scope builder.
- Production `private.platform_admins` contains one registered root; DEMO contains zero. A positive DEMO authorization test therefore cannot run without an approved synthetic root identity and cleanup plan.
- Read-only Supabase function lookup returned Function not found for `platform-admin-console` in both Production and DEMO. The new Edge Function is not deployed.
- Focused local tenant-scope, malformed-settings and filter-injection tests: **9/9 passed**.
- Source-verification run `47236386392` on code snapshot `632dcd3d2b14d2b5fff64b9a87d158376811fb31` completed substantive tests, Deno checks, TypeScript and frontend build successfully; job finalization was still in progress at the last poll.
- The latest source code commit is `fa542855454999ae5a3971f8c15d5643639462a1`; no completed exact-head CI run for this commit was visible at the last poll.
- Branch comparison: 103 commits ahead and 1 behind `main`; PR remains Draft and mergeable. Do not force-push or merge without review.


## Production security follow-up — 2026-12-04

A new read-only Production review is recorded in [Production Security Follow-up](p4-super-admin/PRODUCTION_SECURITY_FOLLOWUP_20261204.md). It adds six release blockers / high-priority checks:

1. Four MantiGO SECURITY DEFINER RPCs still use broad ACTIVE membership-role checks for platform-wide dashboard, financial reporting, ride expiry and captain settlement. Their registry-only proposal remains unapplied.
2. A deferred business-insert trigger assigns one fixed Auth account as ACTIVE BUSINESS_OWNER when no OWNER/BUSINESS_OWNER membership exists. Four active businesses currently depend exclusively on the generated membership pattern. The trigger is absent from all four tracked SQL migration files; the live migration ledger identifies its missing source as `20261028112112_auto_assign_unowned_businesses_to_catalog_owner`. Its effect differs across business registration, provider onboarding and platform-catalog creation flows; the owner-trigger retirement proposal must test all three before any application.
3. The legacy `public.is_platform_admin()` helper still treats any ACTIVE ADMIN/SUPER_ADMIN membership as platform root and is referenced by RLS policies on 24 relations. Current Production snapshot has one eligible user and that user is already in the private root registry, so no current non-registry eligible user was identified; the helper remains a latent privilege-escalation path if tenant admin memberships are added without registry registration.
4. The live `catalog-platform-admin` v25, `business-register` v10, and `ai-studio-assist` v1 Edge Functions still accept SUPER_ADMIN membership metadata as a platform bypass; `private.review_business_approval_atomic` also accepts business-scoped OWNER/ADMIN/SUPER_ADMIN memberships for tenant-wide business approvals. PR #176/#189 contain registry-backed proposals, but none is applied to Production.
5. Paymob callback processing uses unsigned `merchant_order_id` as the primary intent lookup without binding it to HMAC-signed `order.id`. The main payment-intent path does not persist Paymob's order ID; other paths either fail to compare it or store it only after payment. This is a high-priority payment-attribution risk. The deployed payment Edge Function sources are also absent from the tracked repository, so no safe source-controlled fix can be released until those exact versions are exported and tested.
6. Successful online MantiGO payments do not calculate and persist `commission_rate`, `commission_amount`, `captain_net_amount`, or `settlement_status='READY'`. The settlement RPC rejects a NULL commission rate, and the dashboard excludes NOT_READY rows from unsettled totals. PR #192's current atomic proposal does not yet close this gap.

Related remediation work exists as separate Draft proposals: PR #186 (business-owner trigger retirement), PR #176 (business/branch RLS and legacy helper registry-only), and PR #170 (shared permission-helper alignment). These are not Production fixes until exact-head checks, migration reconciliation, isolated role-matrix tests and release approval pass.

PR #157 remains Draft and unmerged. The P4 application source checkpoint `5cb3b3a4c34dfcd5c3c5bfa53cd940c8a3cfefd8` passed build and Source Verification; deployment was skipped. Later changes on the branch are proposal SQL/test and documentation updates, not Production deployments. GitHub has reported the PR mergeable while exact-head checks are queued/unstable; consult PR #157 for the current head and live check status rather than relying on a stale hash in this document. No Production or DEMO changes were made.

The provisioning review also verified that provider onboarding creates an ACTIVE SERVICE_PROVIDER membership and provider profile owner, while the legacy trigger checks only OWNER/BUSINESS_OWNER roles and adds the fixed account anyway. The platform-catalog creation path creates INACTIVE businesses without an owner membership, so trigger retirement must verify its pending-subscriber lifecycle before release.

Provider onboarding has an additional ordering blocker: the live BEFORE activation trigger requires an ACTIVE OWNER/BUSINESS_OWNER membership before a business can transition to ACTIVE, while the current provider onboarding RPC inserts the business as ACTIVE before creating its provider profile/membership. PR #186's trigger-retirement proposal alone is insufficient; pair it with the activation-order correction in PR #176, or choose PR #176's alternative fail-closed owner-trigger replacement. These trigger strategies are alternatives and must not be applied together unchanged.

The MantiGO financial-report proposal was also corrected after comparing it with the live ledger schema: it now uses `gross_amount` and `captain_net_amount` instead of nonexistent legacy `amount`/`captain_amount` fields, with a static regression assertion. This fixes the proposal source only; the deployed RPC remains unchanged and requires staging runtime validation.

Related P0 review work now includes PR #187 (migration source recovery), #189 (registry-backed platform-admin Edge authorization), #188 (MantiGO confirmed-user RPC guards), #186 (owner-trigger retirement alternative), #176 (business/branch RLS plus owner-trigger and provider activation proposals), #170 (shared permission helpers), and #169 (catalogue RPC authorization). These Draft PRs are separate workstreams; overlapping Edge Function and trigger changes must be reconciled before merging.

See [Payment Pipeline Security Review](p4-super-admin/PAYMENT_PIPELINE_SECURITY_REVIEW_20261204.md), Findings 4–5. Paymob order binding, atomic MantiGO event/ledger processing, and source reconciliation are hard release blockers; no Production payment changes were made.

The MantiGO online-payment transition also fails to calculate the commission snapshot or set `settlement_status='READY'`; the settlement RPC rejects a NULL `commission_rate`, and the dashboard excludes NOT_READY rows from unsettled totals. This is a separate payment-launch blocker in Finding 6 of the Payment Pipeline Security Review.

## Current Supabase security lint snapshot — 2026-12-04

The latest read-only security issues check still reports:
- 1 anon-executable SECURITY DEFINER function: `public.get_mnty_targeted_advertisements(...)`. Public ad delivery may be intentional, but the function remains the public data boundary and needs explicit projection/tenant/coordinate/URL tests.
- 92 anonymous-access policy findings. These are not automatically proof of data exposure; each policy must be checked against its table's intended public-read contract and RLS behavior. No bulk revokes were made.
- Leaked-password protection disabled in Supabase Auth. This requires an approved Auth configuration change through the supported dashboard/management surface; it was not changed here.
- 69 authenticated-executable SECURITY DEFINER functions. This is a review queue, not a claim that all 69 are exploitable; each function requires actor binding, tenant/branch scope, search_path, ACL and mutation-invariant review.

These findings remain release gates. Do not mass-revoke grants or rewrite policies based only on linter counts.


### Tenant allowlist enforcement boundary

`public.mnty_platform_admin_manage_business(uuid,text,jsonb,text)` is executable by `authenticated` and checks the private platform-admin registry, but it does not independently enforce the Edge Function's `PLATFORM_ADMIN_TENANT_ALLOWLIST`. A registered root admin can call the RPC directly and operate outside the Edge Function allowlist. Decide explicitly whether the allowlist is a hard authorization boundary or only a UI/API scope guard. If it is a hard boundary, enforce tenant membership in the database contract or restrict RPC execution to the trusted server boundary with a separately verified actor. Do not describe the Edge Function allowlist as a complete database security boundary until this is resolved.


### Existing default-owner memberships — current Production exposure

Read-only aggregate inspection found **4 ACTIVE** `auto_assigned_default_owner=true` memberships across 4 businesses. All 4 belong to the same account, which is not in `private.platform_admins`; none of the 4 businesses currently has another active OWNER/BUSINESS_OWNER membership. Retiring the trigger stops future assignments but does not remove this existing cross-business owner access. Each business's rightful owner must be verified independently, then a separate approved data-repair procedure must add the verified owner and only then revoke the default-owner membership. No row-level changes were made.

