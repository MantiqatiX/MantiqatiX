# Production Security Follow-up — MantiGO Authorization and Business Ownership

Date: 2026-12-04
Repository: `MantiqaTix/mantiqaTix`
Branch: `p4/platform-admin-console-readonly-20261204-r2`
Supabase project inspected: Production project `moyhiluyhjsujhwlyeuu`
Scope: read-only inspection only. No SQL, grants, triggers, Auth settings, data, Edge Functions, or production configuration were changed.

## 1. MantiGO global authorization mismatch — reconfirmed

The live definitions of the following four SECURITY DEFINER functions still authorize broad membership roles rather than the protected platform-admin registry:

| Function | Live authorization predicate | Privileged scope |
|---|---|---|
| `get_mantigo_admin_dashboard_backend(uuid)` | ACTIVE membership with ADMIN, SUPER_ADMIN, OWNER, BUSINESS_OWNER, MANAGER, OPERATIONS or OPERATIONS_MANAGER | Global ride aggregates and financial totals |
| `get_mantigo_admin_financial_report_backend(uuid,timestamptz,timestamptz)` | ACTIVE membership with SUPER_ADMIN, OWNER, BUSINESS_OWNER, ADMIN, OPERATIONS or OPERATIONS_MANAGER | Global financial ledger report |
| `expire_stale_mantigo_rides_backend(uuid,integer)` | ACTIVE membership with ADMIN, SUPER_ADMIN, OWNER, BUSINESS_OWNER, MANAGER, OPERATIONS or OPERATIONS_MANAGER | Expires stale rides across the platform |
| `settle_mantigo_captain_backend(uuid,text,text)` | ACTIVE membership with ADMIN, SUPER_ADMIN, OWNER, BUSINESS_OWNER, ACCOUNTANT, FINANCE_MANAGER or FINANCE | Creates settlement/journal activity for a captain ride |

All four bind the supplied actor ID to `auth.uid()`, deny anon EXECUTE, and are callable by authenticated. Actor binding prevents caller impersonation but does not establish platform-wide authority. The current live definitions also set `search_path=public`.

The existing proposal `supabase/proposals/MANTIGO_GLOBAL_ADMIN_GUARDS.sql` replaces these broad role predicates with `public.mnty_can_platform_admin()`, uses an empty search path, and revokes PUBLIC/anon execution while retaining authenticated execution. Its static test asserts those source contracts and confirms it remains proposal-only.

**Decision:** Do not apply the proposal to Production yet. First reconcile migration provenance, identify every scheduled/server/client caller, test registered-root positive access and ordinary tenant-role negative access in an isolated environment, and verify settlement journal/audit/idempotency invariants. GitHub code-search returned no matches for the three sampled RPC names, but that result is incomplete and is not proof that no callers exist.

## 2. Business ownership trigger — high-priority integrity finding

Read-only Production catalog inspection found:

- A deferred constraint trigger `trg_assign_default_owner_to_unowned_business` runs AFTER INSERT on `public.businesses`.
- The trigger/function is absent from all four SQL migration files currently tracked in `supabase/migrations/` on this branch, including the master schema snapshot. The live 328-row Supabase migration ledger identifies its originating migration as `20261028112112_auto_assign_unowned_businesses_to_catalog_owner`; that exact source file is missing from the repository. Its migration provenance must be recovered before remediation.
- It invokes `public.assign_default_owner_to_unowned_business()`, a SECURITY DEFINER trigger function with `search_path=public,auth`.
- If the newly inserted business has no ACTIVE `BUSINESS_OWNER` or `OWNER` membership, the function looks up one fixed, hard-coded confirmed Auth account and inserts an ACTIVE `BUSINESS_OWNER` membership for that account.
- The generated membership is scoped to the new business, but its tenant falls back to `MNTY-PLATFORM` when the business tenant is null.
- An aggregate-only read-only query found **4 active businesses** currently linked through the generated `AUTO-BIZ-OWNER-*` membership pattern to that fixed account. All four had no other ACTIVE OWNER/BUSINESS_OWNER/SERVICE_PROVIDER membership and no provider profile with a non-NULL `owner_user_id`; the generated membership is their only active owner path in the inspected snapshot. A separate aggregate query confirmed all four generated memberships have `permissions.auto_assigned_default_owner=true` and remain ACTIVE. The same snapshot found **0 businesses with a NULL tenant_id**. This establishes existing impact, but does not determine whether the four assignments were intended or approved.
- The trigger function itself is not directly executable by anon or authenticated; the trigger executes it as part of business insertion.

Additional live creation-path evidence:
- `business-register` v10 inserts an INACTIVE business with `approval_status=PENDING` and no owner membership. The deferred trigger therefore adds the fixed account before approval. `private.review_business_approval_atomic` later creates an ACTIVE `BUSINESS_OWNER` membership for the requester and activates the business, leaving the fixed account as an extra owner.
- `private.review_provider_onboarding_atomic` creates an ACTIVE business, a provider profile with `owner_user_id` set to the requester, and an ACTIVE `SERVICE_PROVIDER` membership in one transaction. The trigger checks only OWNER/BUSINESS_OWNER roles, not SERVICE_PROVIDER or provider-profile ownership, so it also attaches the fixed account to this otherwise owner-bound business. A separate BEFORE INSERT/UPDATE trigger, `trg_legal_business_activation`, rejects ACTIVE businesses unless an ACTIVE OWNER/BUSINESS_OWNER membership already exists and then calls `legal_assert_action`. The current provider RPC inserts the business as ACTIVE before it creates the provider profile or membership, so this ordering is incompatible with the legal gate and requires an atomic activation-order correction.
- `catalog-platform-admin` v25 creates INACTIVE businesses with a PENDING OFFICIAL provider profile whose `owner_user_id` is NULL, but does not create an owner membership in that action. Its later subscriber action creates an INACTIVE BUSINESS_OWNER membership pending payment. Retiring the trigger would leave these platform-created businesses without an ACTIVE owner until the subscriber/payment flow completes; confirm this is the intended state and that all admin workflows still work.

This is not a direct unauthenticated function-call finding. It is a business-ownership and tenant-integrity risk: multiple business creation paths have different legitimate ownership lifecycles, while the trigger applies one fixed-account fallback to all of them. The fallback tenant also deserves review because it can conceal missing tenant assignment rather than fail closed.

**Required remediation design (not applied):**
1. Remove the fixed-account fallback from the trigger path.
2. Require the creating actor/approved provisioning service to supply a validated owner identity and tenant in the same transaction.
3. Fail the business insert if owner and tenant linkage are absent or inconsistent.
4. Preserve the existing valid owner-membership path and make the trigger idempotent under concurrent inserts.
5. Add isolated tests for owner-present, owner-missing, wrong-tenant, inactive-owner, null-tenant, and concurrent creation cases.
6. Audit existing businesses for unexpected default-owner linkage before any migration or data correction.
7. Test the distinct web-registration, provider-onboarding, and platform-catalog creation flows. Preserve provider ownership and verify the pending-subscriber state without relying on a hidden default owner.

Do not run a bulk reassignment or change this trigger in Production without an approved migration, owner mapping, backup/rollback plan, and explicit release authorization.

## 3. Legacy `is_platform_admin()` helper fan-out — high-priority latent authorization risk

The live helper is not registry-backed. Its implementation returns true when the current actor has **any** ACTIVE `user_memberships` row whose role is `ADMIN` or `SUPER_ADMIN`, without requiring a private-registry entry or constraining the membership to a platform scope. It is SECURITY INVOKER and callable by authenticated.

A read-only policy inventory found that this helper is referenced by RLS policies on **24 relations** (23 in `public` and `storage.objects`). The affected surfaces include MantiGO rides/bids, InDrive requests/bids, education requests, job applications, fashion products/orders/services, restaurant inventory/menu/orders/tables, matrimony profiles/requests/contact unlocks, school/teacher profiles, feature flags, used-item fee controls and maintenance attachments. Several of these relations grant authenticated users direct SELECT and/or mutation privileges, while their RLS policies treat this helper as a global bypass.

Current-state qualification: the Production snapshot contains **one distinct user** with an ACTIVE ADMIN/SUPER_ADMIN membership (two memberships across one tenant), and that same user is also present in `private.platform_admins`. Thus this inspection did **not** identify a current non-registry user who can exploit this helper. The defect is nevertheless a latent privilege-escalation path: if a tenant administrator is ever assigned an ACTIVE ADMIN/SUPER_ADMIN membership without being added to the private registry, the helper will elevate that account to global access on every policy that uses it.

**Required remediation design (not applied):**
1. Replace root checks in RLS policies and server functions with a registry-backed predicate such as `mnty_can_platform_admin()`, after checking the exact execution context and avoiding policy recursion.
2. Keep tenant/business/branch authorization as a separate predicate; do not use a global root helper as a substitute for scoped membership.
3. Add regression tests proving a registered platform admin passes, while an ordinary tenant ADMIN/SUPER_ADMIN and an anonymous session fail the global-root branch.
4. Inventory all 24 policy relations and direct table grants; test SELECT/INSERT/UPDATE/DELETE per table before rollout.
5. Reconcile the change against migration history and stage it before Production. Do not bulk-rewrite policies or revoke grants without isolated tests.

## 4. Business provisioning authorization gaps — P0 review required

Read-only inspection of the currently deployed Production code found three additional authorization mismatches:

1. **`catalog-platform-admin` Edge Function v25:** its `isPlatformAdmin` predicate accepts an ACTIVE membership whose role is `SUPER_ADMIN`, business and branch are NULL, and permission JSON contains `scope=PLATFORM` plus `full_control=true`. The function uses this membership-derived result to authorize all platform catalog actions and derive tenant scope. It does not call the private platform-admin registry. The current Production snapshot has one such user and that user is registered, so no current non-registry account was identified; the authorization contract is still weaker than the P4 registry-only model.
2. **`business-register` Edge Function v10:** it similarly treats a tenant membership with `SUPER_ADMIN` plus the same permission flags as a platform bypass, without consulting `private.platform_admins`. Its ordinary creation roles are `SERVICE_PROVIDER`, `BUSINESS_OWNER`, `OWNER` and `ADMIN`; the legacy SUPER_ADMIN branch is a separate bypass.
3. **`ai-studio-assist` Edge Function v1:** the live deployed function uses `isPlatformRootMembership`, which grants developer-assistant access to an ACTIVE SUPER_ADMIN membership with NULL business/branch and `permissions.scope=PLATFORM` plus `full_control=true`. It does not consult the private registry. The tracked candidate now uses `mnty_platform_admin_list_custom_roles`, but that candidate is not the active Production deployment. The current snapshot has one eligible user and that user is registered; this remains a latent privilege-escalation path if a non-registry membership is created.
4. **`private.review_business_approval_atomic(uuid,varchar,varchar)`:** the live SECURITY DEFINER function uses `search_path=public,pg_temp` and authorizes any ACTIVE `OWNER`, `ADMIN` or `SUPER_ADMIN` membership in the approval's tenant. It does not require `business_id IS NULL` and `branch_id IS NULL`, and does not consult the private registry. The Edge Function verifies the bearer token and passes the verified `user.id`, but the database function can still let a business-scoped owner/admin approve a different business's creation request in the same tenant. This is a tenant-internal cross-business approval-scope gap.

The current membership table does not grant authenticated users direct INSERT/UPDATE/DELETE, and the inspected current SUPER_ADMIN/PLATFORM/full_control account is registered. This reduces immediate self-service escalation evidence, but does not make the Edge Function or RPC authorization contracts safe for future role provisioning.

**Required remediation design (not applied):**
- Require registry proof for platform-wide Edge Function actions; keep membership metadata for display only.
- Restrict business-creation approval to tenant-wide OWNER/ADMIN memberships with NULL business and branch scope, or the private platform-admin registry.
- Pin the approval RPC to an empty search path, fully qualify objects, preserve its row lock/idempotency, and verify requester-owner creation and temporary-owner retirement.
- Add negative tests for business-scoped OWNER/ADMIN, branch-scoped ADMIN, tenant SUPER_ADMIN metadata without registry, anonymous sessions and cross-tenant/cross-business approval attempts.

## 5. Additional scoped-function review

### Order status transition

The live `update_order_status_backend` definition binds the actor to `auth.uid()`, locks the order by both order ID and tenant ID, permits customers to cancel only their own PENDING/CREATED orders, and otherwise requires an ACTIVE membership whose tenant, business, and branch cover the order. It enforces an explicit transition matrix and blocks cancellation when the latest non-cancelled/non-failed payment intent is SUCCEEDED. No cross-tenant bypass was demonstrated in this read-only review.

Remaining verification: test every allowed/denied transition, branch-null scope, customer ownership, paid-order cancellation, and concurrent status updates in isolation.

### Employee management

The reviewed employee list/upsert/position-upsert functions bind the actor to `auth.uid()`, reject anonymous sessions, verify tenant/business/branch relationships, use scoped membership or explicit permission checks, constrain employee permission documents to a modules map, and check delegated permissions against the position ceiling. Position changes also clear overrides that exceed the revised ceiling and synchronize linked employee memberships.

No concrete exploit was established from the inspected definitions. However, the permission-ceiling helper contains a legacy tenant-wide `SUPER_ADMIN` path gated by `permissions.scope='PLATFORM'` and `full_control=true`, in addition to the private registry and business-owner/admin paths. This is not the same as the registry-only root-admin policy used by the new P4 console. Confirm that this is an intentional tenant/business delegation model and that no untrusted write path can assign those membership flags.

## 6. Release implications

- The exact PR #157 head `5cb3b3a4c34dfcd5c3c5bfa53cd940c8a3cfefd8` passed Source Verification and GitHub Pages Build on 2026-12-04.
- PR #157 remains Draft and unmerged.
- Passing CI verifies repository checks; it does not remediate the live Production findings above.
- No Production changes were made.
- P4 is not release-approved. The MantiGO global authorization mismatch and business ownership trigger require isolated remediation and verification before launch.

## 7. Related remediation work already in separate Draft PRs

To avoid duplicate changes, the following existing branches contain review-only proposals related to findings in this report:

- **PR #186 — retire the default business-owner trigger:** proposes dropping only `trg_assign_default_owner_to_unowned_business` and its trigger function. This removes the fixed-account fallback, but must be paired with the provider-onboarding activation-order correction because the live BEFORE legal gate requires an owner membership before a business can become ACTIVE. The proposal deliberately does not rewrite the four existing memberships; those require per-business verification and a separately approved repair.
- **PR #176 — P0 business/branch RLS hardening:** includes `P0_PLATFORM_ADMIN_HELPER_REGISTRY_ONLY.sql`, which changes the legacy `public.is_platform_admin()` compatibility helper to delegate to `public.mnty_is_registered_platform_admin()`, preserving the helper signature and grants. It also updates the deployed catalog-platform-admin, business-register and AI Studio authorization contracts, includes `P0_BUSINESS_APPROVAL_REGISTRY_AUTH_HARDENING.sql`, and provides an alternative fail-closed owner-trigger replacement plus `P0_PROVIDER_ONBOARDING_ACTIVATION_ORDER.sql`. The trigger-retirement approach in PR #186 and the trigger-replacement approach in PR #176 are alternatives; do not apply both unchanged. Select one coordinated ownership design and test all creation flows on staging.
- **PR #170 — shared permission helper alignment:** separately hardens `mnty_can` and `mnty_active_membership`; it does not replace the legacy `is_platform_admin()` helper by itself.

All three PRs are Draft/review work and must not be treated as Production fixes until their exact-head checks, migration reconciliation, staging role-matrix tests and release approvals are complete. No proposal from those branches has been applied to Production as part of this review.

## 8. Related Draft PRs and overlap controls

- **PR #185 — Production Edge Function source recovery:** archives 40 deployed functions under the non-deployable `supabase/recovered-production-functions/` tree and now includes the Paymob order-binding review. The five payment snapshots were compared against live Supabase exports and matched exactly. Archive CI was corrected to exclude the Deno snapshot tree from app TypeScript lint while retaining integrity verification.
- **PR #187 — Production migration source recovery:** confirms the 328-row migration ledger and the missing source for `20261028112112_auto_assign_unowned_businesses_to_catalog_owner`. Treat this as a prerequisite to any Production migration.
- **PR #189 — registry-backed platform-admin Edge authorization:** dedicated Edge Function changes for `catalog-platform-admin`, `business-register` and the business-approval entry point. It overlaps with part of PR #176; compare exact implementations and choose one canonical change set before merging.
- **PR #188 — MantiGO confirmed-user RPC guard:** proposal-only hardening for 15 authenticated MantiGO RPCs, including the separate ledger-column correction for captain earnings. It complements, but does not replace, the four global-admin authorization guards in this P4 branch or the separate Paymob order-binding work.
- **PR #192 — MantiGO Paymob atomic webhook:** source verification and Pages checks passed on its latest exact head, but review found missing signed order binding, commission/READY settlement transition, provider/method checks, final-state conflict handling, body limits and payload minimization. Do not deploy it alone.
- **PR #158 — MantiGO payment-intent reservation:** addresses the duplicate-intention race, but must require a non-empty `paymob_intention_order_id` before reusing an intent or returning the client secret. It remains merge-conflicted.
- **PR #169 — catalogue RPC platform-root authorization:** addresses seven catalogue SECURITY DEFINER RPCs, the disabled combined item/price RPC ACL, and branch-scope enforcement. This is distinct from the public Edge Function registry check.
- **PR #170 — shared permission helper alignment:** aligns shared membership/permission helpers with the private platform registry; it does not replace every legacy RLS policy by itself.

All these PRs remain review work. Overlapping changes must be reconciled before merge; no Production SQL or Edge Function was changed by this P4 review.

## Evidence and limitations

Evidence consists of live PostgreSQL catalog/function-definition reads and repository source/test reads performed on 2026-12-04. The database migration ledger count alone is not a complete migration-source reconciliation. No live data was exported into this report. The hard-coded Auth account identifier is intentionally omitted from this document.
