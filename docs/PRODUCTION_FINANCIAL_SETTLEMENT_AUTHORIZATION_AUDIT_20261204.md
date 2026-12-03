# Production financial settlement authorization audit — 2026-12-04

**Project:** MANTIQATIX FINAL / `moyhiluyhjsujhwlyeuu`  
**Method:** read-only live Edge Function and PostgreSQL function-definition/ACL inspection.  
**Production changes:** none.

## Confirmed risks

### 1. `settlement-financial-atomic` v5 — P0 financial integrity risk

The live Edge Function authenticates a caller with Supabase Auth, then calls `create_settlement_and_post_journal` using a service-role client. It forwards client-supplied `gross`, `platformFee`, `net`, `voucher`, beneficiary and business identifiers. The SQL SECURITY DEFINER RPC is executable by `service_role` only and checks an active tenant membership/role using the supplied actor ID, but does not bind that membership to `p_business_id` or validate the beneficiary against the business. It also validates only arithmetic balance, not that the amount is derived from unpaid financial obligations. This can create and post a balanced but unsupported settlement/journal for a different business in the same tenant.

**Candidate action:** fail closed with HTTP 503 until a ledger-derived, business-scoped, actor-bound and idempotent settlement RPC is implemented and staged. The candidate does not call the service-role RPC.

### 2. `settlement-create` v6 — cross-business pending-record risk

The live Edge Function uses the caller's JWT for `create_settlement_backend`, which is safer than a service-role call. However, the SQL helper `assert_financial_membership(p_tenant_id)` checks only for an active finance-capable membership in the tenant; it does not scope the membership to the target merchant beneficiary. The RPC creates a PENDING settlement record from caller-supplied amounts and does not derive the amount from financial obligations.

**Candidate action:** require an active business-wide finance membership for the exact tenant/business, require `beneficiary_type=MERCHANT` and `beneficiary_id=business_id`, and reject partner settlement through this route. This only creates a PENDING request; it does not post a journal or move money. The posting endpoint remains disabled.

### 3. `financial-journal` v4 — unsafe interface / currently non-executable RPC

The live Edge Function accepts a caller-supplied POSTED journal and arbitrary lines, then uses a service-role client. It does not verify a finance membership or pass an actor ID. The called `post_financial_journal` function currently has no EXECUTE grant for `service_role` (or browser roles), so this route fails closed at the database boundary today. Do not grant EXECUTE to make it work. The interface needs a separate actor-scoped, source-ledger-derived posting contract.

**Candidate action:** return HTTP 503 after authenticating the user; do not invoke the service-role RPC.

## Supporting database evidence

- `create_settlement_and_post_journal` is SECURITY DEFINER, pinned to `search_path=pg_catalog, public`, and executable by `service_role` only.
- `create_settlement_backend` is SECURITY DEFINER and invokes `assert_financial_membership`, which binds `auth.uid()` but only checks tenant-level role, not business scope.
- `post_financial_journal` is SECURITY DEFINER, uses `auth.uid()` for `created_by`, but its ACL denies execution to `anon`, `authenticated`, and `service_role`.
- The live `settlement-financial-atomic` Edge Function supplies `p_actor_user_id=user.id` after Auth verification, but the SQL does not check that the membership's `business_id` matches `p_business_id`.
- No production rows were queried or changed for this review.

## Required staging tests before any posting is re-enabled

1. Tenant A owner for Business A cannot post a settlement for Business B.
2. Branch-scoped manager/staff cannot create or post a business-wide settlement.
3. A platform administrator is required for partner settlements.
4. Merchant beneficiary ID must equal the authorized business ID.
5. Amounts must be derived from unsettled obligations, not client input.
6. Replays, concurrent requests, duplicate vouchers and final-state conflicts are idempotent and audited.
7. Journal lines must be derived from the approved chart of accounts and source ledger, with balanced debit/credit and a durable audit trail.
8. A settlement cannot transition to SETTLED without an approved payout confirmation or verified provider event.

## Release boundary

The candidate Edge Function sources and tests in this branch are source-only. They are not deployed. No Production SQL, GRANT, RLS, Auth setting, Edge Function, settlement, journal, payment, wallet or business data was modified. Production has 328 migration-history rows; do not create or apply a migration until that history is reconciled and an isolated staging environment is approved.
