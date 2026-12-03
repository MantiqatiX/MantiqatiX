# MantiGO Paymob callback atomicity proposal

**Status:** Review proposal only; not a migration.  
**Production Edge Function:** `paymob-webhook` v11 remains active.  
**Read-back date:** 2026-12-04.

## Verified Production schema

- `mantigo_financial_ledger.id` is `text`.
- `mantigo_financial_ledger.provider_intent_id` stores the Paymob Intention ID returned as `provider.id`.
- `mantigo_financial_ledger.metadata.paymob_intention_order_id` stores Paymob's `intention_order_id`, which corresponds to the signed transaction callback `obj.order.id`.
- `payment_provider_events.payment_intent_id` references `payment_intents(id)`; it must be NULL for MantiGO ledger events.
- `payment_provider_events` is unique on `(provider, external_event_id)`.
- MantiGO successful cash confirmation calculates the commission and moves settlement status to READY. The electronic callback must lock the same financial terms before settlement.

## Defects and corrected contract

1. Paymob's transaction HMAC covers `order.id`, but not `order.merchant_order_id`. The Edge Function now correlates every local payment record by the signed `order.id` and its persisted `provider_order_id`; for MantiGO it uses `metadata.paymob_intention_order_id`. The unsigned merchant reference is not used.
2. The MantiGO intention creator stores `provider.id` separately from `intention_order_id`. The callback must not compare `order.id` to `provider_intent_id` or overwrite the provider intention ID.
3. MantiGO event and ledger writes must be atomic. Otherwise an event inserted before a failed ledger update causes retries to be acknowledged while the ledger remains pending.
4. The provider-event FK points to `payment_intents(id)`; MantiGO events therefore store `payment_intent_id = NULL` and carry a minimal server-authored `ledger_id` projection in the event JSON.
5. A new transaction against a final ledger state is a reconciliation case, even if the new callback says success again. It must not be silently treated as idempotent or downgrade an existing final state.
6. On a successful electronic payment, the transaction must lock the configured commission rate, calculate commission/net amounts, and set settlement to READY. A failed callback remains FAILED and is not marked paid.

## Proposed RPC

`MANTIGO_PAYMOB_PAYMENT_ATOMICITY.sql` adds a service-role-only SECURITY DEFINER RPC with an empty search path. It locks the ledger, verifies the stored signed Paymob order ID, amount, currency and provider, then updates the MantiGO ledger and records the provider event in one database transaction. Raw card callback fields are not copied into the provider event; only a minimal verified projection is retained.

## Official Paymob contract

The transaction callback documentation says the transaction object is sent as a POST body, transaction HMAC arrives as a URL query parameter, and the HMAC canonical fields include `order.id`, `is_refunded`, and `is_voided`, but not `order.merchant_order_id`, `is_refund`, `is_void`, or `refunded_amount_cents`. The code therefore uses only signed state flags to decide settlement/reversal and never uses the unsigned merchant reference to choose a local record.

Sources:
- [Paymob transaction callbacks](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/transaction-callbacks)
- [Paymob HMAC](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/hmac)

## Release gates

- Reconcile all 328 Production migration-history records before generating a migration.
- Generate this migration through Supabase CLI from reconciled history; do not apply the proposal SQL directly.
- Apply to an isolated staging branch.
- Test successful standalone, captured authorization, failed, pending, refund/void, amount mismatch, currency mismatch, wrong order ID, repeated callback, concurrent callback, final-state conflict, legacy event replay and notification failure.
- Read back the RPC definition, owner, `proconfig`, and effective grants.
- Deploy the Edge Function only after the SQL RPC is proven on staging and the separate Production release is approved.

No Production SQL or Edge Function was changed while preparing this proposal.
