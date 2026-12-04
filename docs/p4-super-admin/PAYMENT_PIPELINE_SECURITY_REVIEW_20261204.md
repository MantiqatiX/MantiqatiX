# Payment Pipeline Security and Reliability Review — 2026-12-04

## Scope

Read-only review of live Production database RPC definitions and deployed Edge Function source:
- `create_payment_intent_backend`
- `claim_digital_page_payment_intent_backend`
- `finalize_digital_page_payment_intent_backend`
- Edge Function `payment-intent` (active version 10, JWT verification enabled)
- Edge Function `paymob-webhook` (active version 11, provider webhook, JWT verification disabled)
- Edge Function `payment-webhook` (active version 4, shared-secret HMAC webhook, JWT verification disabled)

No secrets were read, returned, or changed. No production functions, settings, payments, or data were modified.

## Positive controls verified

### Authenticated payment-intent creation

The `payment-intent` Edge Function:
- Requires a Bearer token and validates it with `auth.getUser`.
- Rejects anonymous users.
- Reads the order from the database rather than trusting browser-provided amount.
- Requires an eligible pending/created order and a complete pricing snapshot.
- Checks customer ownership or finance-role membership when the caller is not the customer.
- Calls `create_payment_intent_backend` through a user-scoped client carrying the caller's JWT.
- Hardcodes the supported provider/payment method to PAYMOB/CARD in this Edge Function.
- Compares the returned authoritative amount and pricing hash/version to the persisted order.
- Creates the Paymob intention server-side using a secret key held in Edge Function environment variables.
- Persisting provider intent ID is conditional on matching pricing hash/version.

The underlying RPC binds the caller to `auth.uid()`, locks the order, checks tenant/business membership for non-customer actors, validates persisted amount/currency/pricing snapshot, and scopes idempotency to the tenant and order.

### Paymob webhook authentication and payment authority

The deployed `paymob-webhook`:
- Requires POST and fails closed if the HMAC secret is not configured.
- Validates Paymob's HMAC-SHA512 signature using a constant-time comparison helper.
- Checks positive amount and currency.
- Compares the provider-confirmed amount/currency against the persisted payment/order amount and currency.
- Uses provider event IDs for idempotency.
- Routes digital-page and subscription payments through dedicated database processing RPCs.
- Routes ordinary order payments through `process_verified_provider_payment`, passing `p_signature_verified=true` only after HMAC validation.
- Does not accept a browser-provided claim as proof of payment.

### Generic signed payment webhook

The deployed `payment-webhook`:
- Requires a configured shared secret.
- Validates a numeric timestamp within a 5-minute window.
- Verifies HMAC-SHA256 over `timestamp + "." + raw body`.
- Requires `signatureVerified === true` in the signed event body.
- Calls the server-side payment processing RPC only after signature validation.

## Finding 1 — MantiGO Paymob webhook event persistence is not atomic with ledger update

**Severity: Medium/High reliability and reconciliation risk; not a demonstrated payment bypass.**

In the MantiGO branch of `paymob-webhook`, the sequence is:
1. Check for an existing `payment_provider_events` row by provider + external event ID.
2. Insert the event as processed.
3. Update the `mantigo_financial_ledger` row only if its status is PENDING.
4. Return an error if the ledger update reports an error.

The event insert and ledger update are separate service-role requests, not one database transaction. If event insertion succeeds but the ledger update fails, a provider retry finds the existing event and returns an idempotent success before retrying the ledger update. The payment may remain PENDING while the webhook reports success on retry.

Also, the ledger update is conditional on `payment_status='PENDING'`, but the Edge Function does not request/verify an affected-row count. A zero-row update can therefore be indistinguishable from a successful update at the handler level.

Recommended correction:
- Replace the two-step service-role write with one database RPC that locks the ledger row, inserts/deduplicates the provider event, validates event/order/amount/currency, updates the ledger, and records the final processing result in one transaction.
- On duplicate event, return the persisted processing outcome; do not blindly return success if the event is incomplete or ledger state is inconsistent.
- Add a reconciliation path for events marked received but not applied.
- Test failure injection between event persistence and ledger update, duplicate concurrent delivery, status mismatch, and amount/currency mismatch.

## Finding 2 — Payment RPC accepts provider and method as caller parameters

**Severity: Low/Medium hardening gap; the current Edge Function fixes these values.**

`create_payment_intent_backend` accepts `p_provider` and `p_payment_method` and checks only that they are non-empty. The deployed `payment-intent` Edge Function currently passes fixed `PAYMOB` and `CARD`, which constrains the normal browser path. The RPC itself remains callable by authenticated clients and does not independently enforce an allowlist.

Recommended correction:
- Enforce a server-side provider/payment-method allowlist in the RPC.
- Prefer provider selection from trusted server configuration, not client parameters.
- Add negative tests for unsupported providers and methods.
- Review any other direct RPC callers before changing the contract.

## Finding 3 — Digital-page intent finalization trusts a client-supplied provider intent ID

Function:
`finalize_digital_page_payment_intent_backend`

Verified:
- Caller must match `auth.uid()`.
- Update is scoped to the caller's own order.
- Requires an active claim token and an order without an existing provider intent.
- Sets provider to PAYMOB and payment state to PENDING; it does not mark the order PAID.
- The deployed Paymob webhook separately verifies HMAC and uses the verified payment processing RPC to change payment state.

Assessment:
This is not evidence that a client can forge a successful payment. However, the function allows the caller to attach an arbitrary provider intent identifier to their own pending order. This may create stale/mismatched provider references or interfere with retries.

Recommended correction:
- Prefer creating the provider intention server-side and persisting its returned ID in the same trusted Edge Function workflow.
- If this RPC remains, require a server-issued, one-time claim bound to the exact order, provider, amount, currency, and intent ID; do not accept an unverified provider ID from the browser.
- Add tests proving arbitrary IDs cannot create paid state or prevent recovery/retry.

## Additional webhook hardening

The Paymob webhook validates the HMAC and amount/currency, but the inspected source does not show an explicit request-body byte limit or provider event timestamp/replay-age check. Provider event idempotency is present; a strict payload size cap and provider event age policy should be considered, with compatibility checked against Paymob's documented callback contract.

The generic `payment-webhook` does have a 5-minute timestamp window and raw-body HMAC verification.

## Release disposition

- Payment intent creation authorization: positive source review; isolated tests still required.
- Provider webhook signature validation: positive source review; test vectors and negative signature tests still required.
- MantiGO event/ledger atomicity: release gate for reliable settlement reconciliation.
- Provider/method allowlist: hardening gate before exposing more direct RPC consumers.
- Digital-page provider intent ID finalization: review and preferably retire or move behind trusted server-side provider creation.
- No Production change performed.

## Finding 4 — Paymob callback trusts unsigned merchant_order_id without binding it to signed order.id

**Severity: High / P0 payment-attribution integrity risk. No exploit was executed against Production.**

The deployed Paymob callback verifier concatenates the documented HMAC fields, including `order.id`, but not `order.merchant_order_id`. The handler then reads `order.merchant_order_id` as `merchantRef` and uses it as the primary lookup key for subscription, digital-page, MantiGO and ordinary payment intents. It falls back to `order.id` only when the merchant-reference lookup returns no row; it does not reject a mismatch when the unsigned merchant reference resolves to a different valid intent.

Production evidence:
- Paymob's transaction callback documentation identifies `order.id` as the Paymob order ID used to correlate the callback to the internal order bound during intention creation. The intention API documents `special_reference` as a merchant reference returned in the callback as `merchant_order_id`.
- The deployed HMAC field concatenation includes `order.id`, but not `order.merchant_order_id`.
- `payment-intent` v10 sends `special_reference=paymentIntentId` but persists only `provider_intent_id`; the Production `payment_intents` table has a `provider_order_id` column, but this flow does not populate it.
- `subscription-payment-intent` v5 persists `provider_order_id`, but the webhook prefers a successful `merchantRef` lookup and does not compare the stored order ID when that lookup succeeds.
- `mantigo-payment-intent` v6 stores `metadata.paymob_intention_order_id`, but the MantiGO webhook branch does not select or compare that value.
- `digital-page-payment-intent` v6 finalizes only `provider_intent_id`; `finalize_digital_page_payment_intent_backend` has no provider-order-ID parameter. The later processing RPC stores the callback's `order.id` but does not compare it to a previously persisted expected order ID.
- `process_verified_provider_payment` and `process_verified_subscription_payment` do not accept a provider order ID, so they cannot independently bind the signed order ID to the selected intent.
- The MantiGO branch also inserts the provider event and updates the ledger in separate requests, as described in Finding 1.

**Risk scenario:** if a valid signed callback's unsigned `merchant_order_id` is changed to reference another existing intent with the same amount and currency, the current lookup path can select that other intent while the HMAC still authenticates the original signed `order.id`. This creates a potential cross-intent payment attribution and fulfillment risk. Actual exploitability depends on the availability/guessability of target references and provider callback behavior; no live manipulation test was performed.

**Required correction before payment launch:**
1. Persist Paymob's returned `intention_order_id` / order ID for every payment flow at intention creation. Fail closed if the provider does not return it; verify the update affected exactly one row.
2. Resolve the payment record by the HMAC-signed `order.id` first. Treat `merchant_order_id` only as a secondary reference and require it to equal the expected `special_reference` for the resolved intent.
3. Pass `p_provider_order_id` into every atomic processing RPC and compare it to the persisted value under the same row lock/transaction. Do not rely on the Edge Function check alone.
4. For MantiGO, replace the separate event insert and ledger update with one transactional RPC that binds signed order ID, ledger ID, event ID, amount and currency; handle old partial events by reconciling their persisted outcome rather than blindly returning idempotent success.
5. Add tests for a valid HMAC with a mismatched merchant reference, two intents with identical amount/currency, missing or stale provider order ID, duplicate and concurrent callbacks, event replay across different intents, and no ledger/fulfillment mutation on mismatch.

Paymob references:
- [Transaction callbacks](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/transaction-callbacks)
- [HMAC](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/hmac)
- [Create intention](https://developers.paymob.com/paymob-docs/developers/intention-apis/create-intention)

## Finding 5 — Deployed payment Edge Function source is not tracked in the repository

Production has active versions of `paymob-webhook` v11, `payment-intent` v10, `mantigo-payment-intent` v6, `subscription-payment-intent` v5 and `digital-page-payment-intent` v6. Their live source was read through Supabase, but no corresponding directories for these functions exist under the repository's tracked `supabase/functions/` tree on `main`.

This means the current Production payment implementation cannot be reproduced, reviewed, tested, or safely promoted through the checked-in source pipeline. Export the exact deployed versions into version control first, record their active versions and checksums, then make the order-binding and atomicity fixes against that baseline. Do not deploy an untracked hotfix.


## Finding 6 — MantiGO online payments do not lock commission or become settlement-ready

Live Production function definitions show:
- `lock_mantigo_fare_backend` inserts the ledger row with `commission_rate=NULL`, `commission_amount=0`, `captain_net_amount=gross_amount`, and `settlement_status='NOT_READY'`.
- `confirm_mantigo_cash_payment_backend` is the inspected path that reads `mantigo_financial_config.commission_rate`, computes commission/net, persists `commission_rate`, `commission_amount`, `captain_net_amount`, and sets `settlement_status='READY'`.
- The live Paymob MantiGO webhook only updates `payment_status`, payment reference, transaction ID and confirmation timestamp. The atomic proposal in PR #192 currently follows the same incomplete transition.
- `settle_mantigo_captain_backend` raises `COMMISSION_NOT_LOCKED` if `commission_rate IS NULL`.
- `get_mantigo_admin_dashboard_backend` includes only `READY` and `HELD` rows in its unsettled total.

Therefore, a successful online MantiGO payment can remain un-settleable and absent from the unsettled dashboard. The online atomic payment transition must calculate and persist the commission snapshot and set the correct settlement state, or commission must be locked at fare-lock time consistently for both cash and online flows. Add transaction tests for exact gross/commission/net amounts, READY state, authorized settlement, and failure not becoming settlement-ready.

