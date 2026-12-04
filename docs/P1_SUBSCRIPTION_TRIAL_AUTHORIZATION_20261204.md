# P1 — Subscription trial authorization hardening (2026-12-04)

## Confirmed Production finding

Read-only review of the active Production Edge Function `subscription-start-trial` v4 and `public.start_business_trial_backend(uuid,text,text,integer,text,uuid)` found:

- The Edge Function validated a bearer token but only checked for any ACTIVE membership matching the supplied business ID.
- The SQL function also accepted any ACTIVE membership for the actor/business pair; it did not restrict the role to `OWNER` or `BUSINESS_OWNER`.
- The live Production data contains an ACTIVE business-scoped `CUSTOMER` membership, so the role gap is not purely hypothetical.
- The RPC is callable only by `service_role`; the Edge Function verifies the user token and supplies the server-derived actor UUID.
- The SQL function returned an existing subscription for any matching idempotency key without checking business, actor, tier, sector, or duration. The table has a unique idempotency-key index but no unique active-subscription-per-business index.
- The `SUBSCRIPTION_ACTIVATION` legal requirement is currently `required=true, enabled=false`. This proposal calls `legal_assert_action` so the legal gate is respected if later enabled, but it does not publish or enable any agreement.

## Candidate changes

1. Require ACTIVE membership role `OWNER` or `BUSINESS_OWNER` in both Edge Function and SQL.
2. Bind the actor to the business tenant and lock the business row during trial creation.
3. Restrict tier code to an active `subscription_tier_prices` entry and keep the existing 1–90 day bound.
4. Serialize idempotency keys and compare all material request fields before returning an existing subscription.
5. Prevent a second non-terminal subscription (`TRIALING`, `PENDING_PAYMENT`, `ACTIVE`, `PAST_DUE`) for the same business.
6. Keep the RPC ACL service-role-only; do not expose it directly to clients.
7. Add an explicit CORS allowlist for the canonical Pages origin and local development origins.

## Validation boundary

- Static contract tests are included in `P1_SUBSCRIPTION_TRIAL_AUTHORIZATION.test.mjs`.
- Deno type-check is wired into source verification.
- No PostgreSQL execution, transaction/concurrency test, or end-to-end trial flow is claimed.
- No Production or DEMO resource was changed. The SQL is a proposal only; do not deploy or apply it until migration provenance is reconciled and isolated PostgreSQL tests pass.
- The trial duration range and single non-terminal subscription rule should be reviewed against the commercial subscription policy before merge.
