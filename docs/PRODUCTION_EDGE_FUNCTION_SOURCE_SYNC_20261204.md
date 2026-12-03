# Production Edge Function source synchronization — 2026-12-04

## Scope

Read-only inventory of all active Edge Functions in Production Supabase project `moyhiluyhjsujhwlyeuu` on 2026-12-04, followed by source-only synchronization into GitHub. The manifest contains **45 active functions**.

This PR does not deploy functions, change `verify_jwt`, rotate secrets, alter Auth/RLS/grants, or modify Production data.

## Source inventory

| Function | Production version | verify_jwt | Repository source status |
|---|---:|---:|---|
| `mnty-registration-review` | v6 | `true` | exact-production-readback |
| `ai-studio-assist` | v1 | `true` | candidate-differs-from-production |
| `mnty-customer-registration` | v5 | `true` | exact-production-readback |
| `mnty-push-dispatch` | v5 | `false` | candidate-differs-from-production |
| `catalog-platform-admin` | v25 | `true` | exact-production-readback |
| `digital-page-order-create` | v5 | `true` | exact-production-readback |
| `marketing-lead-create` | v9 | `true` | exact-production-readback |
| `erp-product-create` | v5 | `true` | exact-production-readback |
| `cleanup-catalog-media` | v4 | `false` | exact-production-readback |
| `api` | v20 | `false` | exact-production-readback |
| `subscription-start-trial` | v4 | `true` | exact-production-readback |
| `legal-center` | v5 | `true` | exact-production-readback |
| `health` | v5 | `false` | exact-production-readback |
| `approval-list` | v4 | `true` | exact-production-readback |
| `legal-consent` | v4 | `true` | exact-production-readback |
| `public-catalog` | v14 | `false` | exact-production-readback |
| `order-create` | v12 | `true` | exact-production-readback |
| `legal-cms` | v7 | `true` | exact-production-readback |
| `mnty-provider-onboarding-submit` | v7 | `true` | exact-production-readback |
| `paymob-webhook` | v11 | `false` | snapshot-only-production-v11 |
| `facebook-page-import` | v3 | `true` | candidate-differs-from-production |
| `business-branch-admin` | v8 | `true` | exact-production-readback |
| `mnty-provider-onboarding-review` | v4 | `true` | candidate-differs-from-production |
| `order-status-update` | v7 | `true` | exact-production-readback |
| `business-register` | v10 | `true` | exact-production-readback |
| `catalog-admin` | v34 | `false` | candidate-differs-from-production |
| `legal-gate` | v5 | `true` | exact-production-readback |
| `erp-purchase-receive` | v4 | `true` | exact-production-readback |
| `business-onboarding-status` | v4 | `true` | exact-production-readback |
| `mantigo-payment-intent` | v6 | `false` | exact-production-readback |
| `business-deactivate` | v4 | `true` | exact-production-readback |
| `settlement-financial-atomic` | v5 | `true` | exact-production-readback |
| `business-approval` | v7 | `true` | exact-production-readback |
| `subscription-payment-intent` | v5 | `true` | exact-production-readback |
| `payment-intent` | v10 | `true` | exact-production-readback |
| `ai-gemini-proxy` | v12 | `true` | exact-production-readback |
| `directory-listings` | v20 | `false` | exact-production-readback |
| `financial-journal` | v4 | `true` | exact-production-readback |
| `post-financial-journal` | v4 | `true` | exact-production-readback |
| `smm-gateway` | v14 | `true` | exact-production-readback |
| `settlement-create` | v6 | `true` | exact-production-readback |
| `digital-page-payment-intent` | v6 | `true` | exact-production-readback |
| `payment-webhook` | v4 | `false` | exact-production-readback |
| `public-catalog-directory` | v26 | `false` | exact-production-readback |
| `owner-orders` | v2 | `true` | exact-production-readback |

## Source parity handling

- `exact-production-readback`: the repository source was copied from the read-only deployed function source or was verified byte-for-byte against the live function.
- `candidate-differs-from-production`: current source contains a reviewed candidate or type-only correction, so the deployed version is preserved under `supabase/production-snapshots/` instead of overwriting the candidate.
- `snapshot-only-production-v11`: the deployed Paymob v11 source is preserved as an immutable snapshot. PR #135 is a separate atomic v12 candidate and is not deployed.

Immutable snapshots:
- `supabase/production-snapshots/ai-studio-assist/v1/`
- `supabase/production-snapshots/catalog-admin/v34/`
- `supabase/production-snapshots/paymob-webhook/v11/`
- `supabase/production-snapshots/facebook-page-import/v3/`
- `supabase/production-snapshots/mnty-provider-onboarding-review/v4/`
- `supabase/production-snapshots/mnty-push-dispatch/v5/`

## Authentication review

All 11 active functions with `verify_jwt=false` received a compensating-control source review. Public endpoints are read-only/consent-gated; private routes use manual JWT, HMAC or server-secret checks. See [Edge Function Gateway Authentication Review](EDGE_FUNCTION_GATEWAY_AUTH_REVIEW_20261204.md).

## Validation

- `scripts/verify-production-edge-function-manifest.test.mjs` asserts that the complete active function inventory is recorded, every function has a source path or snapshot, known drift is explicit, and entrypoints do not contain common hardcoded credential formats.
- `scripts/list-production-edge-function-entrypoints.mjs` enumerates every tracked entrypoint and snapshot.
- `.github/workflows/source-verification.yml` runs the manifest test and `deno check` against every tracked Production Edge Function entrypoint and immutable snapshot.

## Release safety

1. Do not deploy from `supabase/production-snapshots/`.
2. Do not assume the repository source is a Production release approval.
3. For a drifted function, review the candidate diff against its snapshot, run security and integration tests, then deploy only through a separately approved release.
4. Preserve the Production `verify_jwt` setting shown in the manifest until an explicit security review approves a change.
5. Keep provider credentials exclusively in Supabase secrets; the manifest contains metadata only.

**Result:** all 45 active Production Edge Functions now have an explicit repository source or immutable deployed-version snapshot. This is source synchronization, not a deployment or certification of each function's business behavior.
