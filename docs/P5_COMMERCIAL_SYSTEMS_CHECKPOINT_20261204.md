# P5 Commercial Systems — Production Checkpoint (2026-12-04)

**Repository:** `MantiqatiX/mantiqatiX`  
**Production Supabase:** `moyhiluyhjsujhwlyeuu`  
**Audit mode:** read-only Production inspection; source-only changes are on `feat/p5-atomic-purchase-receipt-20261204`.

## Executive result

P5 is **not production-complete**. The database contains the commercial schema and multiple SECURITY DEFINER RPCs, but the production financial tables inspected in this checkpoint are empty and no real payment/settlement lifecycle has been demonstrated. The current P5 blocker is not missing table creation; it is end-to-end transactional integrity, server authorization, ledger posting, and staging evidence.

## Verified Production facts

- Production Supabase is ACTIVE_HEALTHY on Postgres 17.6.
- The Production migration ledger contains 328 entries; the repository currently tracks only four SQL migration files. Do not generate/apply a new Production migration from this incomplete history.
- No Supabase staging branch exists.
- The inspected operational/financial tables returned zero rows: orders, wallet accounts, wallet transactions, commission transactions, payment intents, payment provider events, settlement transactions, financial obligations, stock balances, and inventory transactions.
- Core P5 tables have RLS enabled and FORCE ROW LEVEL SECURITY.
- `receive_purchase_stock_backend` exists in Production but currently has no EXECUTE grant for anon, authenticated, or service_role.
- `erp-purchase-receive` is deployed as v4 but its deployed source was not tracked in the repository's main branch at audit time.

## Confirmed P5 gaps

### 1. Inventory receiving — atomicity gap

Production `erp-purchase-receive` v4 performs these as separate PostgREST writes:
1. Read/create/update `stock_balances`.
2. Insert `erp_purchase_receipts`.
3. Insert `inventory_transactions`.

If step 2 or 3 fails after step 1 commits, stock can be overstated without a matching receipt/transaction. The database already has unique constraints on `(business_id, receipt_number)` and `(warehouse_id, product_id)`, but the deployed Edge Function does not wrap the three writes in one transaction.

A pre-existing `receive_purchase_stock_backend` RPC contains row-locking and transactional writes, but it is not executable by any API role. Its current body also does not verify purchase-order approval or branch-scoped membership.

**Source-only correction in this branch:**
- Add the deployed Edge Function source to version control.
- Route receiving through one authenticated RPC instead of direct table writes.
- Add a proposal-only SQL replacement with empty `search_path`, active business/warehouse/product checks, branch-aware membership, approved/posted purchase-order validation, receipt-number idempotency, atomic stock upsert, and inventory transaction insert.
- Grant RPC execution only to `authenticated` in the proposal; no grant was applied to Production.
- Add contract tests and CI type-check/test steps.

**Known remaining limitation:** Production has no `erp_purchase_order_items` table in the inspected schema. The receipt RPC therefore cannot yet enforce received quantity against a per-product ordered quantity. Add purchase-order line items and over-receipt rules before calling the ERP purchasing workflow complete.

### 2. Accounting and payment reconciliation

Production `process_verified_provider_payment` atomically confirms a successful Paymob payment, creates commission/provider obligations, and writes a commission transaction. Its returned reconciliation row explicitly uses:
- `reconciliation_status = RECONCILED`
- `ledger_status = NOT_POSTED`

This is operational reconciliation, not a completed general-ledger posting. Production `chart_of_accounts` currently contains **zero rows**, so the settlement RPC's required accounts (1020 and beneficiary-specific accounts) are absent. Account mapping and a tested journal-posting step remain required before accounting can be marked complete.

### 3. Settlement execution and authorization

- `create_settlement_backend` is executable only by `service_role`, while deployed `settlement-create` v6 calls it through a user-scoped client. This path is inconsistent with the live function ACL and must be verified/fixed before use.
- `settlement-financial-atomic` v5 calls `create_settlement_and_post_journal` through service role. The RPC checks for an active finance-capable tenant membership but the inspected predicate does not bind that membership to the target business/branch.
- The settlement RPC requires chart-of-accounts entries 1020 and either 2010 or 2050/5030 depending on beneficiary type. Production currently has zero `chart_of_accounts` rows, so settlement journal posting cannot complete until the chart is provisioned and verified.
- The settlement RPC creates and posts journal entries and marks the settlement `SETTLED`; this alone is not evidence that an external bank/wallet payout actually occurred. A provider-confirmed payout reference and reconciliation lifecycle are still needed.

### 4. Paymob callback

- Production `paymob-webhook` remains v11.
- PR #135 remains Draft and contains the proposal-only atomic MantiGO callback path.
- During review, the candidate was corrected to distinguish Paymob's intention ID (`provider.id`) from the Paymob order ID (`provider.intention_order_id` / callback `obj.order.id`). The MantiGO payment-intent Edge Function persists these as different values.
- No Production webhook, SQL, grants, or payments were changed.

## Tests and release gates

The new purchase-receipt contract test covers:
- actor/tenant/business/branch authorization;
- approved purchase-order binding;
- receipt-number idempotency before stock mutation;
- atomic warehouse/product balance increment;
- inventory transaction insertion in the same RPC;
- authenticated-only RPC execution;
- Edge Function use of one authenticated RPC and absence of direct table writes.

The source-verification workflow now includes Deno type-checking and Node contract tests for the new Edge Function.

Before Production rollout:
1. Reconcile all 328 Production migration-ledger entries with source-controlled history.
2. Obtain approval for an isolated Supabase staging branch/cost.
3. Generate a proper migration through Supabase CLI; do not copy the proposal directly into Production.
4. Test successful receipt, duplicate retry, conflicting receipt number, concurrent same receipt, concurrent first-stock creation, wrong tenant/business/branch, unapproved/void PO, product/warehouse mismatch, and rollback after injected failure.
5. Verify stock balance equals the sum of posted inventory transactions.
6. Complete PO line-item schema and over-receipt controls.
7. Verify accounting journal posting, settlement beneficiary scope, and payout confirmation separately.

## Safety record

This checkpoint did not change Production data, SQL, RLS, grants, Auth settings, Edge Functions, secrets, orders, inventory, wallets, payments, or settlements. All P5 changes in this branch are source/proposal/test material only.
