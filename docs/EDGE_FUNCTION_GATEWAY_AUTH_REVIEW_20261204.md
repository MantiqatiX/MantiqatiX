# Edge Function gateway-authentication review — 2026-12-04

## Scope

Read-only review of all active Production Edge Functions whose Supabase gateway setting is `verify_jwt=false` (11 functions). The purpose is to document the compensating control; `verify_jwt=false` does not by itself mean the endpoint is unauthenticated.

This is a source review, not a penetration test or proof that every secret is configured correctly in Production.

## Reviewed functions

| Function | Production version | Intended access | Compensating control / decision |
|---|---:|---|---|
| `api` | v20 | Mixed public/private API router | Private routes validate the Bearer token with `auth.getUser`; public routes are explicitly read-only. |
| `catalog-admin` | v34 | Platform-admin operations | Validates the Bearer token and calls `mnty_can_platform_admin`; deployed v34 source is preserved as a snapshot because main has a newer candidate. |
| `cleanup-catalog-media` | Live manifest | Internal cleanup only | Requires `x-cleanup-token` and validates it through the service-side cleanup-token RPC before deleting storage objects. |
| `directory-listings` | Live manifest | Public directory placeholder | Currently returns an empty/disabled directory response; no business contact/listing payload is exposed. |
| `health` | Live manifest | Monitoring only | Requires the configured health-monitor token in the Authorization header before returning service/database diagnostics. |
| `mantigo-payment-intent` | v6 | Authenticated customer payment initiation | Manually validates the Bearer token with `auth.getUser` and scopes the ledger lookup to `customer_id = user.id`. v6 has a retry/reservation gap; candidate PR #158 is not deployed. |
| `mnty-push-dispatch` | Live manifest | Internal push dispatch only | Requires the `x-mnty-push-secret` value to match the server-side configured secret before sending notifications. Current main adds typed secret data and safer unknown-error normalization; deployed v5 is preserved as a snapshot. |
| `paymob-webhook` | v11 | Payment-provider callback | Verifies Paymob HMAC. The deployed MantiGO callback path still has the known event-FK/atomicity defect; PR #135 is not deployed. |
| `payment-webhook` | Live manifest | Payment-provider callback | Verifies `x-payment-signature` using `PAYMENT_WEBHOOK_SECRET` and rejects timestamps outside the five-minute freshness window. |
| `public-catalog` | Live manifest | Public read-only catalog | No write path; customer contact visibility is filtered through explicit public-contact consent. |
| `public-catalog-directory` | v26 | Public read-only directory | No write path; public contact fields are consent-gated and the endpoint uses bounded public listing queries. |

The exact deployed versions and per-function flags are recorded in `supabase/production-edge-function-manifest.json`; the matching local CLI configuration is in `supabase/config.toml`.

## Review decisions

1. The public endpoints (`public-catalog`, `public-catalog-directory`) are intentionally public and read-only. Contact fields remain consent-gated.
2. The directory placeholder (`directory-listings`) is disabled and returns no listing data.
3. Internal cleanup, health and push endpoints have explicit shared-secret checks; they must never expose those secret values to a browser bundle or logs.
4. The API router, catalog admin and MantiGO payment-intent endpoint perform their own user-token validation because gateway JWT verification is disabled.
5. Payment webhooks rely on provider signature verification, not browser authentication. Their event idempotency and ledger updates require separate verification.

## Release controls

- Do not change a function's `verify_jwt` setting without updating both the manifest and `supabase/config.toml`, then reviewing the compensating authentication path.
- Never treat a public CORS allowlist as authentication.
- Keep shared secrets in Supabase secrets/server-side settings only.
- Require negative tests for missing, invalid, expired and cross-tenant credentials before deploying a custom-authenticated function.
- Require replay/idempotency tests for every payment webhook.
- This review does not authorize deployment of any source candidate or production configuration change.
