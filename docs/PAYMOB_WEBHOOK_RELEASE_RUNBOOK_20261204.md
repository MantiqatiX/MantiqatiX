# Paymob webhook release runbook — 2026-12-04

## Authentication boundary

The Production `paymob-webhook` Edge Function is deployed with `verify_jwt=false` because Paymob does not send a Supabase user JWT. The endpoint authenticates callbacks with the Paymob HMAC-SHA512 signature and the server-side `PAYMOB_HMAC_SECRET`.

The tracked `supabase/config.toml` preserves this setting:

```toml
[functions.paymob-webhook]
verify_jwt = false
```

Do not deploy this function with default JWT verification enabled; Paymob callbacks would fail before the handler runs. Do not disable HMAC verification.

## Pre-deployment gates

1. Reconcile all 328 Production migration-history entries and generate the atomic MantiGO callback migration through Supabase CLI.
2. Apply the generated migration to isolated staging only after explicit cost approval.
3. Run the PostgreSQL positive/negative, concurrent duplicate, event replay, rollback and failure-injection tests.
4. Test Paymob Test Mode standalone success, failed, pending, authorization-only, capture, refund, partial refund and void callbacks.
5. Verify HMAC query parameter precedence, invalid signature rejection, malformed amount/ID rejection, amount/currency mismatch and exact persisted provider-order binding.
6. Confirm MantiGO event insert and ledger update commit or roll back together.
7. Verify no HMAC, PAN suffix, payment token, redirect URL, payment-key claim, billing/contact details or raw callback is written to audit payloads.

## Deploy command (only after approval)

```bash
supabase functions deploy paymob-webhook --no-verify-jwt
```

Use the already configured Supabase project link and set `PAYMOB_HMAC_SECRET` through the Supabase secrets manager. Never put the secret in source, workflow logs or a command argument stored in shell history.

## Rollback

Keep the previous Production function bundle and deployment version available. If the new handler rejects legitimate Paymob Test Mode callbacks, restore the previous function source with `--no-verify-jwt` while preserving the HMAC secret. Do not remove the atomic RPC migration or reverse financial records automatically; reconcile payment-provider events and ledger states before retrying.

## Current status

The candidate source and SQL proposal are not deployed. Production `paymob-webhook` v11 remains active. The atomic SQL remains under `supabase/proposals/`, not `supabase/migrations/`.
