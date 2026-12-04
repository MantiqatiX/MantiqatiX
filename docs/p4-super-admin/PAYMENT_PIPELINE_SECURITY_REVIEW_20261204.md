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
