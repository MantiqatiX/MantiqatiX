# Production readiness

**BLOCKED — source proposal only.**

## Newly confirmed release blockers (2026-12-04)

- The live Production database exposes only the two legacy purchase-order authority RPCs among the seven proposed P5 RPCs. Both are SECURITY DEFINER and currently executable only by postgres; authenticated clients cannot call them.
- The new PO-line and PO-event tables are not present in the inspected schema.
- The live `erp-purchase-receive` Edge Function is version 4, not the reviewed P5 implementation. Its source reads the service-role key and performs stock, receipt, and inventory-transaction writes as separate REST operations. It does not enforce the P5 line-bound/approved-PO/remaining-quantity workflow. Do not enable the P5 UI against this production function.
- The other six P5 Edge Functions are absent from the live function inventory.
- Both latest GitHub Actions workflows failed at their source-safety step. Their P5 tests, syntax checks, full build, and deployment did not run. The exact failing assertion has not yet been recovered from run logs.

## Required release sequence

1. Reconcile all 328 Production migration-ledger entries with source-controlled migrations.
2. Approve an isolated Supabase staging branch and cost.
3. Generate a CLI migration from reconciled history.
4. Apply only in staging.
5. Verify function owner, grants, RLS, and SECURITY DEFINER behavior.
6. Replace the legacy receiving implementation only after the required P5 schema and RPC dependencies are installed and verified in staging.
7. Test duplicate/concurrent receipts, over-receipt, cross-tenant and wrong-branch attempts, unapproved PO, and injected failures.
8. Reconcile stock balances, inventory transactions, PO line received quantities, and receipt sums.
9. Build and test purchasing UI and responsive/accessibility states.
10. Fix both failing CI workflows and obtain passing checks for the exact release commit.
11. Obtain review and explicit release approval.

## Production change status

No Production SQL, grants, Edge Functions, secrets, data, or deployments were changed during this review. Do not merge or deploy this branch until the blockers above are closed.


12. Verify exact branch matching: a branch-null membership must not list/detail branch-specific POs, use branch-specific lookup rows, create/submit/approve branch POs, add lines, or receive into branch warehouses. Verify branch members cannot access sibling branches and global records remain available only in global scope.


## Additional blockers confirmed 2026-12-04

- Branch-isolation predicates that treated branch-null memberships as all-branch access were corrected in source and regression contracts. This is not yet PostgreSQL-verified.
- The previous CI failure root cause was the default ESM import of TypeScript in `purchaseOrdersClient.test.mjs`; the test now uses a namespace import. The updated run is queued and must complete successfully before considering CI green.
- Production has 328 migration-ledger entries, while this branch tracks only four migration files. The 324-entry source-history gap must be reconciled before generating or applying any migration. Do not infer missing migration contents from the live schema or ledger names.
- A Supabase development branch creation was blocked pending explicit cost confirmation. The current quote returned by Supabase is **$0.01344 per hour** for a branch. No branch was created.



## Latest verification and remaining platform gates — 2026-12-04

- Source-verification run `47272200101` on `ebb73ade89f5716fa6db76ceda163adff63d5d99` passed: 76/76 source-contract tests, seven P5 esbuild syntax checks, seven P5 Deno type checks, repository TypeScript validation, and production frontend build.
- This does not replace PostgreSQL staging, RLS identity tests, concurrency/fault injection, supplier/payables validation, GL posting, or backup/restore drills.
- Project-wide Supabase advisors reported 69 authenticated-executable SECURITY DEFINER functions, one anon-executable SECURITY DEFINER ad-targeting function, and disabled leaked-password protection. These require a separate authorization/configuration audit; do not attribute them to P5.
- Live migration ledger/source mismatch remains 328 live entries versus four tracked migration files (324 source-history entries absent).
- A development branch has not been created. Supabase quoted **$0.01344/hour** for a branch; creation requires explicit cost confirmation.


## Commercial correctness blockers

- `erp_purchase_orders` has no currency column. `businesses.settings` has no currency key in the inspected live rows. The UI formats totals using the current dashboard currency setting, which is not snapshotted on the PO.
- The approval threshold is hard-coded at 5000 with no currency dimension or configurable business policy.
- No supplier/vendor master exists in the inspected schema; `supplier_id` is an unvalidated varchar.
- Before production, establish and persist an authoritative currency policy (including historical PO currency), align the approval threshold with that currency, and implement or explicitly defer supplier-master/payables integration. Do not claim financial or purchasing accounting completion until resolved.


## Additional live RLS finding — cross-business read scope

A read-only check of the live Production RLS policies and grants found:
- The `MNTY-PLATFORM` tenant currently contains 10 businesses.
- `authenticated` has SELECT privilege on `warehouses`, `stock_balances`, and `inventory_transactions`.
- The permissive member-read policies on those three tables match an active membership by `tenant_id` only; they do not constrain `business_id` or `branch_id`. The inspected restrictive policies only exclude anonymous sessions and do not narrow business scope.
- Therefore, any authenticated user with an active membership in this shared tenant can satisfy the read policy for rows belonging to other businesses in the same tenant. This is a confirmed cross-business read-scope weakness at the policy-definition level; verify with real identities in staging.
- `catalog_items` has no authenticated SELECT table privilege in the inspected ACL, so its tenant-only policy is not directly exploitable through ordinary table SELECT as currently granted.
- P5 avoids these direct reads and uses scoped SECURITY DEFINER RPCs, but this does not remediate the existing policies for other application modules.

Treat the three table policies as a separate high-priority platform security blocker. Reconcile all consumers and replace tenant-only read predicates with the intended business/branch authorization in an isolated staging migration; do not apply a broad policy change directly to Production.
