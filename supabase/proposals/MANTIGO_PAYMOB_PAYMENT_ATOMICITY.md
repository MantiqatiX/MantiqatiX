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
