# P1 — SMM order idempotency and wallet debit consistency (2026-12-04)

## Confirmed Production mismatch

- Production `smm-gateway` v14 inserts `idempotency_key` into `public.smm_orders` and queries the same column when handling a duplicate request.
- Production `public.smm_orders` does not contain an `idempotency_key` column and has no unique index on `(user_id, idempotency_key)`.
- Therefore `place_order` cannot persist its initial order row against the current schema; the duplicate lookup also targets a nonexistent column. The route returns `ORDER_CREATE_FAILED` before the wallet debit/provider submission path.
- Production `smm_debit_wallet` locks the wallet row but does not check whether the same order reference was already debited. The wallet transaction table has no unique debit-reference index. The table was empty at review time, so the proposed unique index has no existing rows to reconcile.

## Candidate changes

1. Track all seven deployed `smm-gateway` source files under `supabase/functions/smm-gateway/`.
2. Add nullable `smm_orders.idempotency_key`, a bounded-length check, and a unique per-user idempotency index.
3. Add a unique per-user debit reference index to `smm_wallet_transactions`.
4. Update `smm_debit_wallet` to lock the wallet, return success for an exact existing debit, reject mismatched amount replays, and debit/insert in one database transaction.
5. Keep the debit RPC executable only by `service_role`.
6. Add static contract tests and Deno type-check wiring.

## Validation boundary

- Static source assertions are included in `P1_SMM_ORDER_IDEMPOTENCY.test.mjs`.
- No Production or DEMO SQL was executed. The proposal is not applied.
- No PostgreSQL compile, concurrency, duplicate-race, wallet-balance, or provider end-to-end test is claimed.
- This is a candidate source/schema repair only; do not deploy until migration provenance is reconciled and isolated PostgreSQL tests pass.
