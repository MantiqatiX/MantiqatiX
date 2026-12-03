# Production API Edge Function — v19 source baseline

This directory preserves the source read back from the active Supabase Production Edge Function as a repository baseline.

## Retrieved deployment metadata

- Project: `MANTIQATIX FINAL` (`moyhiluyhjsujhwlyeuu`)
- Function slug: `api`
- Deployment status: `ACTIVE`
- Active version at retrieval: `19`
- Gateway JWT verification: `verify_jwt=false`
- Supabase entrypoint: `source/index.ts`
- Read-back source file: `index.ts` (16573 characters)
- Supabase-reported deployment artifact SHA-256 (`ezbr_sha256`): `73e3451bd30b219d5e0db01700b020cc4daaec6e87f96fa177a0dd02990b2386`
- Retrieved: 2026-12-03

The SHA above is the deployment artifact hash reported by Supabase. It is not represented as a locally recomputed hash of this individual TypeScript file.

## Important behavior observed

The function disables gateway JWT verification, but the deployed source independently requires an `Authorization: Bearer` token and validates it using Supabase Auth `getUser(token)` before protected routes. Do not remove or bypass that check.

The function creates a service-role Supabase client. Explicit resource authorization inside the function is therefore security-critical and must be tested independently of table RLS.

## Baseline rules

- `index.ts` is preserved as the v19 read-back baseline, not a claim that its authorization is safe.
- Do not deploy this baseline as a new release without a reviewed remediation.
- Do not overwrite the live function or change Production configuration as part of baseline tracking.
- Implement new authorization behavior in reviewable changes with positive and negative tests.
- Inspect the direct RPC grants and bodies (including `create_order_backend` and `confirm_cash_payment`) before treating Edge Function checks as sufficient.
