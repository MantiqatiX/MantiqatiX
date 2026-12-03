# MantiGO Paymob intent reservation — 2026-12-04

## Production finding

The active Production `mantigo-payment-intent` function is v6 and remains unchanged. Read-only source review found this order of operations:

1. Read a customer-owned ledger row in `REQUIRED` or `PENDING`.
2. If a complete Paymob intent is not already stored, call Paymob.
3. Update the ledger only where `payment_status = REQUIRED`.
4. Check only the PostgREST error, not whether an update row was returned.

This allows a retry/concurrent request to call Paymob again when the ledger is already `PENDING` but the previous intent is not fully persisted. It also permits a successful HTTP response to be returned without proving the ledger update affected a row. A provider timeout after remote creation can leave an ambiguous, unrecorded intention.

## Candidate behavior in this PR

The candidate uses the existing ledger columns and metadata; it adds no migration:

- Only `REQUIRED` rows with no provider intent, no client secret and no previous request marker may be reserved.
- A conditional update changes `REQUIRED → PENDING` before calling Paymob. It is scoped by ledger ID, authenticated customer ID, current status, null provider intent and provider allowlist.
- Only one concurrent caller can win that conditional reservation. A losing caller receives `PAYMENT_INTENT_ALREADY_RESERVED` and does not call Paymob.
- A fully persisted `PENDING` Paymob intent is reused.
- A `PENDING` row with missing provider ID/client secret, or any previous request marker without a complete intent, returns `PAYMENT_INTENT_RECONCILIATION_REQUIRED`. It is never automatically retried.
- The Paymob response is persisted only if the same request marker still owns the pending row and the provider ID is still null. The function verifies that one row was returned before exposing the client secret.
- Provider transport errors, rejected/malformed responses, or persistence failures leave the reservation pending and mark it `RECONCILIATION_REQUIRED`. This is intentionally fail-closed.
- The current Pages origin `https://mantiqatix.github.io` is allowed while retaining the legacy `https://islamnagy2022-eng.github.io` origin.

## Important limitation

The database reservation and external Paymob request cannot be one distributed transaction. If the provider request times out after Paymob created an intention but before the response was received, the ledger remains `PENDING` with a reconciliation marker. An operator must query/reconcile the provider outcome before any retry or reset. The candidate deliberately does not guess that the request failed.

This is a single-flight reservation and reconciliation guard, **not** a claim of end-to-end exactly-once payment processing.

## Required staging tests before deployment

1. Two simultaneous requests for the same ledger: exactly one reservation wins and at most one Paymob request is sent.
2. Retry after a fully persisted intent: the same client secret and provider intent ID are returned; no new provider request.
3. Provider timeout after reservation: ledger remains pending/reconciliation-required; a second request is blocked.
4. Provider success followed by ledger persistence failure: no client secret is returned; reconciliation is required.
5. Wrong customer, wrong provider, non-REQUIRED status, PAID/FAILED/REFUNDED status and stale request marker are rejected.
6. A successful payment callback updates the same ledger exactly once through the separately reviewed atomic webhook path.

**Dependency:** Production `paymob-webhook` v11 still has the known MantiGO event/ledger atomicity and foreign-key issue. Do not deploy this intent candidate until the separate atomic webhook correction (PR #135) is reviewed, staged and deployed.

## Release boundary

- Production `mantigo-payment-intent` v6 remains active.
- The exact v6 source is preserved at `supabase/production-snapshots/mantigo-payment-intent/v6/`.
- This candidate is not deployed and does not modify Production SQL, secrets, payment attempts or customer data.
- No live payment was created or attempted during this review.
