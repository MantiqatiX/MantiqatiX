# P5 execution report — refreshed 2026-12-04

- Branch: `feat/p5-purchase-order-final-20261204`
- PR: [#173](https://github.com/MantiqaTix/mantiqaTix/pull/173)
- Latest reviewed head: `0388ad0f9cd8f26bf68d0d62fb8e4b63ded80825`.
- PR remains open and unmerged. No review approvals were recorded in the latest read.

## Delivered in source

- Purchase-order header create and submit/approve RPC proposals with server-derived totals.
- Append-only PO lines with catalog snapshots and idempotent line-number handling.
- Line-bound receiving with PO/line row locks, over-receipt rejection, derived unit cost, receipt/stock/inventory transaction writes, and append-only lifecycle event writes in the same PostgreSQL transaction.
- Tenant/business/branch-scoped paginated list and detail read proposals.
- Scoped product/warehouse lookup RPC and caller-JWT Edge Function.
- Seven caller-JWT Edge Functions: list, detail, create, status, add-line, receive, and lookups.
- Connected `PurchaseOrdersWorkspace` in the merchant dashboard: list/detail, draft creation, line entry, submit, role-aware approval, and receiving. The workspace calls Edge Functions rather than directly selecting or mutating purchase-order, inventory, catalog, or warehouse tables.
- Membership selection fails closed for missing or ambiguous business membership; scope changes clear prior data; line and receipt retries retain stable request IDs until success.
- Approval UI recognizes both `SUBMITTED` and `PENDING_APPROVAL`, matching the backend's threshold-based approval routing.
- Line and receipt idempotency keys are retained until the post-mutation detail refresh succeeds, so a successful write followed by a failed refresh can be retried with the same request identity.

## Live database and deployment evidence — refreshed

- The inspected Supabase Production project is active and reports PostgreSQL 17.6; its migration ledger contains 328 entries.
- The live database contains the ERP purchase-order header and receipt tables, inventory transactions, stock balances, catalog items, warehouses, memberships, and the two legacy authority functions `create_purchase_order_backend` and `update_purchase_order_status_backend`.
- A read-only catalog query found only those two of the seven proposed P5 RPCs. Both legacy functions are SECURITY DEFINER and their current ACL is `{postgres=X/postgres}`; authenticated callers cannot execute them.
- The proposed PO-line table and lifecycle-event table are not part of the inspected live schema. The five P5 SQL files remain review proposals and have not been applied.
- The live Edge Function inventory contains `erp-purchase-receive` version 4, but not the other six P5 Edge Function slugs. The deployed v4 source is not the P5 implementation: it reads the service-role key, performs membership/catalog/warehouse checks using service-role queries, does not bind receiving to a persisted PO line or enforce approval/remaining quantity, and performs stock, receipt, and inventory-transaction writes as separate REST operations rather than one database transaction. Its duplicate receipt path returns the existing receipt without comparing the submitted payload. Treat this deployed function as a release blocker; do not infer that the improved source implementation is live.
- No P5 SQL proposal, Edge Function, grant, secret, or production data was changed during this inspection.

## CI evidence — latest reviewed head

For head `0388ad0f9cd8f26bf68d0d62fb8e4b63ded80825`:
- GitHub Actions run 47242125495 (source verification) completed with **failure** at step `Verify source safety contracts`. Subsequent tests/type-check/build steps were skipped.
- GitHub Actions run 47242125237 (GitHub Pages build workflow) completed with **failure** at step `Verify source safety`. Build and upload steps were skipped; deployment was skipped.
- The available run metadata did not expose the assertion/log text, so the exact failing assertion remains undetermined. Do not represent the suite as passing.
- No PR reviews or approvals were recorded in the latest read.

## Verification status

- Historical source-contract baseline: 55 passed; that is not a result for the current head.
- Current client and SQL/Edge source-contract tests are present, but the current CI runs failed before reaching the P5 test suite.
- The seven-function syntax verification script was not reached in the latest CI runs.
- PostgreSQL proposal compilation/application, staging RLS identity tests, cross-tenant and wrong-branch tests, concurrency/fault injection, full app build/typecheck, browser/mobile/accessibility E2E, and backup/restore remain unverified.
- Supabase security advisors also report pre-existing project-wide findings, including one anon-executable SECURITY DEFINER function, 69 authenticated-executable SECURITY DEFINER functions, and disabled leaked-password protection. These are project-wide findings and were not attributed to the P5 proposals because the proposed RPCs are not deployed.

## Release decision

**BLOCKED / NOT CERTIFIED.**

Do not merge or deploy on the basis of source inspection alone. Before release:

1. Reconcile the 328-entry production migration ledger with the exact five SQL proposals and inspect existing RPC signatures, constraints, indexes, grants, RLS, and table owners.
2. Create/approve an isolated staging branch; do not apply proposals to Production as a test.
3. Compile and apply the ordered proposals in staging, then verify function owners, SECURITY DEFINER search paths, ACLs, RLS, and rollback behavior.
4. Replace the legacy receiving implementation only as part of a coordinated release after its required schema/RPC dependencies are deployed and tested. Verify that no service-role key is used in user-facing receiving flows.
5. Run duplicate-ID/order-number/receipt tests, concurrent receiving, over-receipt, forced event-write failure, tenant/branch isolation, and retry/idempotency tests using real authenticated identities.
6. Fix and rerun both failing GitHub Actions workflows; then run the complete current source-contract and seven-function syntax suites, whole-app build/typecheck, and browser/mobile/accessibility E2E.
7. Reconcile receipts, PO line received quantities, stock balances, and inventory transactions. Add supplier/payables and double-entry GL posting before claiming end-to-end accounting completion.
8. Complete backup/restore, monitoring, rollback, and deployment drills; obtain independent review and explicit release approval.

No Production SQL, grants, Edge Functions, data, secrets, or deployment were changed during this review.


## Branch isolation correction — 2026-12-04

A source review found that `branch_id IS NULL OR branch_id = requested_branch` treated a branch-null membership as access to every branch. The P5 proposals now require exact membership-to-scope matching with `IS NOT DISTINCT FROM` for create/status/line/receive/list/detail/lookups. Global-scope lookups include only global products/warehouses; branch lookups include global products plus products in the selected branch, while warehouses must match the selected branch exactly. Receiving requires the warehouse branch to match the PO branch exactly. Regression assertions were updated in the SQL/Edge source-contract suites. These remain source-level changes and still require PostgreSQL integration tests before rollout.


## Additional source audit and CI repair — 2026-12-04

### Branch isolation defect corrected in source
A deeper review found that predicates of the form `membership.branch_id IS NULL OR membership.branch_id = requested_branch` made a branch-null membership implicitly valid for every branch. The five P5 SQL proposals now use exact membership-to-scope matching with `IS NOT DISTINCT FROM` for PO create/status, line creation, receiving, list/detail, and lookup authorization. List results are restricted to the requested branch including global-only scope. Global lookups return only global products/warehouses; branch lookups return global or matching-branch products/warehouses. Receiving requires the warehouse branch to match the PO branch exactly. Corresponding source-contract assertions were updated. PostgreSQL identity tests are still required.

### CI failure root cause and fix
The failed CI log was recovered. The source-safety gate passed; the P5 SQL/Edge source tests passed, but `src/lib/purchaseOrdersClient.test.mjs` failed during module initialization because it imported TypeScript with a default ESM import and `ts.ModuleKind` was undefined in the runner. The test now imports the TypeScript namespace (`import * as ts from 'typescript'`). A new CI run was queued against the updated branch; its completion and result are pending. Do not treat it as passing until the exact head has completed successfully.

### Migration history drift
A fresh comparison found 328 entries in the live Supabase migration ledger, while the current P5 branch contains only four files under `supabase/migrations`. Therefore 324 ledger entries have no one-to-one source migration file in this branch. The 2026-11-10 master schema file may be a consolidated baseline, but it does not provide the missing per-version source history. This is a hard staging/migration-reconciliation blocker: do not generate or apply a new migration by guessing the missing history.
 

## Latest CI result — 2026-12-04

- Exact verified source head: `ebb73ade89f5716fa6db76ceda163adff63d5d99`.
- GitHub Actions source-verification run **47272200101** completed **success**.
- `SOURCE_SAFETY=PASS`.
- P5/current source-contract suite: **76 passed, 0 failed**.
- All seven P5 Edge Functions passed the esbuild TypeScript syntax check.
- All seven P5 Edge Functions passed `deno check --no-lock`.
- The workflow's broader repository tests, TypeScript validation (`npm run lint`), and production frontend build completed successfully.
- This verifies source and build gates only. It does not compile/apply the five P5 SQL proposals against PostgreSQL, prove RLS under real identities, or validate concurrent receiving. No production deploy occurred.

## Project-wide Supabase security advisor — separate release gate

A fresh read-only Supabase security-advisor review (observed 2026-12-04) reported:
- 69 authenticated-executable `SECURITY DEFINER` functions across the project. The advisor result did not identify P5 proposed RPCs among these; the P5 RPCs are not deployed. These functions require a separate function-by-function authorization review, not a blanket assumption that all are exploitable.
- One anon-executable `SECURITY DEFINER` function, `get_mnty_targeted_advertisements`. Its inspected definition returns active/approved ad fields and location-match metadata; confirm the public exposure is intentional and keep it limited to public creative data.
- Supabase Auth leaked-password protection is disabled and should be enabled before production launch.
- Ten tables were flagged as RLS-enabled without policies. This normally fails closed for ordinary roles, but table grants/owners and intended access paths still require review.
These are project-wide findings, not introduced by the P5 source changes. They remain open and must be tracked independently before claiming whole-platform production certification.


## Commercial data decisions still required

- The live `erp_purchase_orders` table has no currency column, and the inspected `businesses.settings` JSON has no currency key for any of the ten current business rows. The workspace formats amounts using the current `adminSettings.currency` UI setting (default `ج.م`), so an existing PO does not preserve the currency used when it was created.
- The backend routes totals above **5000** to `PENDING_APPROVAL`, but the threshold has no currency or business-level configuration. It is not safe to interpret that threshold for multiple currencies or changing currency settings.
- Before release, define the platform's supported currency policy. Either enforce one fixed currency and persist it on each PO, or add a server-owned business currency setting and snapshot its ISO currency code on each PO. The approval threshold must be defined in that same currency or configured per currency/business.
- The live schema has no supplier/vendor master table or FK for `supplier_id`; the current UI accepts a manually entered supplier identifier. Do not describe supplier selection, validation, or payable reconciliation as complete.


## Additional live RLS finding — cross-business read scope

A read-only check of the live Production RLS policies and grants found:
- The `MNTY-PLATFORM` tenant currently contains 10 businesses.
- `authenticated` has SELECT privilege on `warehouses`, `stock_balances`, and `inventory_transactions`.
- The permissive member-read policies on those three tables match an active membership by `tenant_id` only; they do not constrain `business_id` or `branch_id`. The inspected restrictive policies only exclude anonymous sessions and do not narrow business scope.
- Therefore, any authenticated user with an active membership in this shared tenant can satisfy the read policy for rows belonging to other businesses in the same tenant. This is a confirmed cross-business read-scope weakness at the policy-definition level; verify with real identities in staging.
- `catalog_items` has no authenticated SELECT table privilege in the inspected ACL, so its tenant-only policy is not directly exploitable through ordinary table SELECT as currently granted.
- P5 avoids these direct reads and uses scoped SECURITY DEFINER RPCs, but this does not remediate the existing policies for other application modules.

Treat the three table policies as a separate high-priority platform security blocker. Reconcile all consumers and replace tenant-only read predicates with the intended business/branch authorization in an isolated staging migration; do not apply a broad policy change directly to Production.
