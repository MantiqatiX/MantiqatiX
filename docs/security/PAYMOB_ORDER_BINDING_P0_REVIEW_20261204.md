# P0 Payment Security Review — Paymob Order Binding

Date: 2026-12-04
Supabase Production project: `moyhiluyhjsujhwlyeuu`
Branch: `security/p0-paymob-order-binding-20261204`
Scope: read-only review and source recovery. No Production writes or payment tests were performed.

## Production source baseline

The deployed versions were exported to this branch:
- `paymob-webhook` v11
- `payment-intent` v10
- `mantigo-payment-intent` v6
- `subscription-payment-intent` v5
- `digital-page-payment-intent` v6

These are source snapshots only. They are not approved for deployment.

## P0 finding — unsigned merchant reference is used as the primary payment lookup

The deployed webhook's HMAC input includes `order.id`, but does not include `order.merchant_order_id`. The webhook reads `order.merchant_order_id` as `merchantRef` and queries by that reference first. It falls back to signed `order.id` only when the merchant-reference lookup finds no row. If the unsigned reference points to another valid intent, the handler does not reject the mismatch.

Paymob's documentation identifies `order.id` as the Paymob order ID to correlate with the internal order bound during intention creation. The Intention API describes `special_reference` as the merchant reference returned in the callback as `merchant_order_id`. The published HMAC field list includes `order.id` but not `merchant_order_id`.

Sources:
- https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/transaction-callbacks
- https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/hmac
- https://developers.paymob.com/paymob-docs/developers/intention-apis/create-intention
- https://wizard.paymob.com/

### Affected flows observed in Production

| Flow | Intention creation | Stored order binding | Webhook behavior |
|---|---|---|---|
| Ordinary order | `special_reference=paymentIntentId` | `payment-intent` v10 stores `provider_intent_id`, but not `provider_order_id` | Looks up by merchant reference first; no signed-order binding |
| Subscription | `special_reference=MANTIQATIX-SUB-{intent.id}` | v5 stores `provider_order_id` | Uses merchant-reference lookup first; does not compare stored provider order ID when it resolves |
| MantiGO | `special_reference=ledger.id` | v6 stores `metadata.paymob_intention_order_id` | Looks up by ledger ID only; does not read/compare stored order ID |
| Digital page | `special_reference=order.id` | v6 finalization stores only `provider_intent_id`; no provider order ID parameter | Looks up by merchant reference first; processing RPC stores callback order ID after selection but does not compare it to an expected persisted value |

The database RPCs reinforce the gap:
- `process_verified_provider_payment` does not accept a provider order ID.
- `process_verified_subscription_payment` does not accept a provider order ID and records subscription events with a NULL `payment_intent_id`.
- `process_verified_digital_page_payment_backend` accepts the callback order ID but updates `provider_order_id` after selecting the order; it does not require a pre-existing matching value.
- MantiGO has no atomic webhook-processing RPC; event insertion and ledger update are separate requests.

### Risk

A valid signed callback can potentially be presented with a different unsigned merchant reference pointing to another existing intent with the same amount and currency. That can cause the transaction to be attributed to the wrong internal order/ride/subscription. This is a high-priority integrity risk; no exploit was attempted against Production.

## Additional reliability findings

1. **MantiGO event/ledger atomicity:** event insert commits before ledger update. A retry sees the event and returns idempotent success even if the ledger remains PENDING. The conditional update does not check affected-row count.
2. **MantiGO intention persistence race:** v6 accepts both REQUIRED and PENDING states, but writes only where payment_status=REQUIRED. A PENDING row without a complete stored intent can create a new Paymob intention and return its client secret even when the conditional update affected zero rows.
3. **Subscription failure path:** failure events update the subscription intent outside the success-processing RPC and do not persist a provider event in the same transaction.
4. **Generic payment-intent failure path:** it inserts the failure event and updates payment_intents separately; it does not verify affected-row count.
5. **Event replay mapping:** several Edge Function pre-checks return idempotent success on an existing provider event without checking that the event belongs to the same internal intent. The ordinary success RPC does check this, but the Edge Function currently returns before calling it.
6. **Provider integration binding:** the webhook does not compare `obj.integration_id` to the configured integration ID.
7. **Webhook resource limits:** the webhook parses JSON without an explicit byte limit and has no provider event-age policy.

## Production data snapshot

At the read-only inspection time, aggregate counts were:
- `payment_intents`: 0
- `subscription_payment_intents`: 0
- `digital_page_orders`: 0
- `mantigo_financial_ledger`: 0
- Paymob `payment_provider_events`: 0

This means no existing payment records were found that require an order-ID backfill in this snapshot. It does not remove the need for safe migration/reconciliation before first live payment.

## Required implementation sequence

1. Persist Paymob's returned `intention_order_id` / order ID for every flow when the intention is created. Fail closed if missing and verify exactly one row was updated.
2. Resolve callbacks by HMAC-signed `order.id` first. Then require `merchant_order_id` to equal the expected `special_reference` for that exact record.
3. Pass and validate provider order ID inside each atomic database payment RPC, under the same row lock/transaction.
4. Replace MantiGO's two-step event/ledger write with one transactional RPC. On duplicates, verify event-to-ledger mapping and repair old incomplete events rather than blindly returning success.
5. Make failure callbacks atomic and idempotent, and verify event ownership before returning idempotent success.
6. Verify configured Paymob integration ID, final payment state, amount, currency, provider transaction ID and event uniqueness.
7. Add a strict body-size cap; define provider callback-age/replay handling based on the current Paymob contract.
8. Test mismatched merchant reference, same-amount intents, wrong order ID, missing provider order ID, duplicate/replayed event, concurrent callbacks, failed payment, refund/void callback, and failure injection between event and ledger writes.
9. Run sandbox/staging tests against the exact exported source and isolated database. No Production deployment until the source, SQL migrations, webhook contract and reconciliation runbook are approved.

## Source-of-truth gap

Before this branch, the five deployed payment functions above were absent from the tracked `supabase/functions/` source tree. The exported baseline closes that source-recovery gap for these five functions only; it does not imply all 45 deployed Edge Functions are reconciled.

## Release disposition

**Payment launch is blocked** until order binding and MantiGO event/ledger atomicity are implemented and verified. This branch contains only the deployed source snapshots and this review document; no runtime behavior has been changed.

## Additional MantiGO settlement invariant — online payments do not become settleable

Live Production definitions show:
- `lock_mantigo_fare_backend` creates a ledger row with `commission_rate=NULL`, `commission_amount=0`, `captain_net_amount=gross_amount`, and `settlement_status='NOT_READY'`.
- `confirm_mantigo_cash_payment_backend` is the inspected path that reads `mantigo_financial_config.commission_rate`, computes commission/net, writes `commission_rate`, `commission_amount`, `captain_net_amount`, and sets `settlement_status='READY'`.
- The deployed Paymob webhook only updates `payment_status` and payment references for MantiGO. The atomic proposal in PR #192 currently does the same and does not compute commission or set READY.
- `settle_mantigo_captain_backend` raises `COMMISSION_NOT_LOCKED` when `commission_rate IS NULL`.
- `get_mantigo_admin_dashboard_backend` includes only READY/HELD ledger rows in its unsettled total.

Therefore a successful online payment can remain impossible to settle and absent from the dashboard's unsettled total. The atomic online-payment transition must calculate and persist the commission snapshot and set the correct settlement state, or the system must lock the commission at fare-lock time for both cash and online flows. Add transaction tests proving exact commission/net amounts, READY state, successful authorized settlement, and no READY state on failed payment.


## Related generic webhook — `payment-webhook` v4

The generic shared-secret callback is separate from the Paymob-specific `paymob-webhook`. It verifies HMAC-SHA256 over `timestamp + "." + raw_body` and enforces a five-minute timestamp window, which is a sound replay-control baseline. It still reads the full request body without an explicit byte limit. Add a conservative body-size cap before `req.text()`, and keep the raw-body signature verification unchanged. This does not mitigate the Paymob `merchant_order_id` binding issue above.
