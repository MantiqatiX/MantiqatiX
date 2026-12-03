# Production API Edge Function — v19 immutable source baseline

This file documents the exact source recovered from the active Supabase Production Edge Function `api` version 19. The immutable baseline is preserved separately from the integration candidate.

## Retrieved deployment metadata

- Project: `MANTIQATIX FINAL` (`moyhiluyhjsujhwlyeuu`)
- Function slug: `api`
- Deployment status at retrieval: `ACTIVE`
- Active version at retrieval: `19`
- Gateway JWT verification at retrieval: `verify_jwt=false`
- Supabase entrypoint at retrieval: `source/index.ts`
- Immutable GitHub source: `supabase/functions/api/baselines/v19/index.ts`
- Read-back source length: `16573` characters
- Supabase-reported deployment artifact SHA-256: `73e3451bd30b219d5e0db01700b020cc4daaec6e87f96fa177a0dd02990b2386`
- Retrieved: 2026-12-03

The SHA above is the deployment artifact hash reported by Supabase. It is not represented as a locally recomputed hash of this individual TypeScript file.

## Source integrity

The immutable v19 file was read back from commit `9491a3b48773e8ca442155b9542c48e9ed5c261e` and copied without modification to the baseline path above. The current `supabase/functions/api/index.ts` is the reviewed integration candidate and intentionally differs from deployed v19.

## Important behavior observed in v19

- The gateway has `verify_jwt=false`, but the source independently requires a Bearer token and validates it using Supabase Auth `getUser(token)`.
- The function uses a service-role Supabase client. Resource authorization inside the function is therefore security-critical.
- The v19 catalog and order/payment handlers contained tenant-only authorization checks that did not consistently bind membership to business and branch.

## Platform-root authorization

The RPC `mnty_can_platform_admin()` delegates to the broad `mnty_can('admin', ...)` permission engine and is not sufficient as a private-registry-only root check. The API candidate is being moved to `mnty_is_registered_platform_admin()`, a dedicated boolean SECURITY DEFINER function whose source is in `supabase/migrations/20261203153000_platform_admin_registry_boolean_guard.sql`. This migration must be applied before the API candidate is deployed. It checks only `private.platform_admins`, rejects anonymous sessions, and grants execute only to `authenticated`.

## Baseline rules

- Never edit `baselines/v19/index.ts`; it is historical evidence of the deployed source.
- `index.ts` is a candidate for a later reviewed deployment, not evidence of what is live.
- Do not deploy until CI, route-level integration tests, RPC review, and release approval are complete.
- No Production function, SQL, RLS, Auth, payment, order, wallet, or business data was changed as part of source recovery or this PR.
