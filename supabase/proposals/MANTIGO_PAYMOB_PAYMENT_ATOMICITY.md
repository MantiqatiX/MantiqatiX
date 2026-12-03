# MantiGO Paymob callback atomicity proposal

**Status:** Review proposal only. Not a migration.  
**Source of truth:** Read-only Production schema inspection, 2026-12-04.  
**Production Edge Function:** `paymob-webhook` v11 remains active.

## Verified schema facts

- `mantigo_financial_ledger.id` is `text`.
- `payment_provider_events.payment_intent_id` is nullable and has a foreign key to `payment_intents(id)`, not to `mantigo_financial_ledger(id)`.
- `payment_provider_events` has a unique constraint on `(provider, external_event_id)`.
- `mantigo_financial_ledger` has a unique provider-intent index on `(provider, provider_intent_id)`.
- MantiGO payment states include `PENDING`, `PAID`, `FAILED`, `REFUNDED`, and `CASH_CONFIRMED`.

## Defects found in the current webhook candidate

1. It writes the MantiGO ledger ID into `payment_provider_events.payment_intent_id`, violating the actual FK relationship unless a coincidental payment_intents row exists.
2. It inserts the provider event before updating the MantiGO ledger. If the update fails, retries see the event and return idempotent success without retrying the ledger update.
3. It does not check whether the conditional ledger update affected a row, so a zero-row update can be reported as success.

## Proposed correction

`MANTIGO_PAYMOB_PAYMENT_ATOMICITY.sql` adds a service-role-only, empty-search-path SECURITY DEFINER RPC that:

- Locks the target MantiGO ledger row with `FOR UPDATE`.
- Revalidates ledger ID, Paymob order ID, amount, currency, signature-verification input and payment state.
- Inserts the provider event with `payment_intent_id = NULL`, preserving the actual FK contract.
- Stores a minimal redacted event projection, not the raw card callback payload.
- Updates the ledger and inserts the event in the same database transaction.
- Uses the unique provider/event constraint for idempotency and detects cross-ledger replay.
- Never downgrades a final payment state; conflicting signed callbacks are recorded as `RECONCILIATION_REQUIRED`.

The webhook candidate calls this RPC and sends the customer notification only after the transaction returns successfully.

## Release gates

- Reconcile all 328 Production migration-history entries before generating a migration.
- Generate the migration with the Supabase CLI; do not apply the proposal SQL directly.
- Apply to an isolated staging branch and test success, failure, duplicate delivery, concurrent delivery, event conflict, amount mismatch, currency mismatch, final-state conflict and notification failure.
- Read back the deployed function definition, owner, `proconfig`, and effective ACLs.
- Deploy the Edge Function only after the RPC migration passes staging and receives explicit Production release approval.

No Production SQL or Edge Function was modified by this proposal.

## Additional Paymob callback safeguards — 2026-12-04

- The Edge Function now caps callback JSON at 256 KiB while streaming the request body, rejects malformed UTF-8/JSON and rejects an explicitly non-JSON content type or a callback type other than `TRANSACTION`.
- HMAC input must be a 128-character SHA-512 hex digest before the constant-time comparison is attempted.
- Provider-event JSONB uses a strict audit projection. It omits HMAC values, card PAN suffixes, payment tokens, redirect URLs, payment-key claims and billing/contact data.
- A provider event ID already attached to another `payment_intent_id` is rejected as a replay mismatch. Failed payment-intent transitions are conditional on `status = 'PENDING'`, checked after update, and recoverable on a retry if the event insert previously failed. Conflicting final states are returned for reconciliation rather than downgraded.
- The MantiGO lookup uses `merchant_order_id` as the first ledger reference and `metadata->>paymob_intention_order_id` as the fallback. The SQL RPC independently verifies that metadata value against Paymob's callback `order.id`; `provider_intent_id` remains the separate Paymob Intention ID and is never conflated with the order ID.

## Auth/Capture settlement boundary

Paymob's current transaction callback documentation says `captured_amount` can represent multiple partial captures. That field is not in the documented transaction HMAC concatenation, so this callback alone cannot prove that the full amount was captured. The candidate therefore leaves every non-standalone Auth/Capture transaction unsettled and returns `PAYMENT_CAPTURE_REQUIRES_RECONCILIATION` (503) until an independently authenticated transaction inquiry/settlement path exists. This intentionally delays those payment types rather than crediting a possibly partial capture.

Standalone successful transactions remain eligible for normal signature, order, amount, currency, idempotency and ledger checks.
