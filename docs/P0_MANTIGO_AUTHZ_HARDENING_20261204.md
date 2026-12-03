# P0 MantiGO authorization and SECURITY DEFINER hardening — current-main candidate

**Date:** 2026-12-04  
**Base:** `main` at `7d0d8a6f77520f904f0c8d9e5a3e79fe29f01689`  
**Scope:** Source-only SQL proposals and static regression tests. No Production SQL, Auth, RLS, GRANT, Edge Function, ride, payment, wallet, or user data was changed.

## Work carried forward

This branch refreshes the P0 candidate from the latest `main`, rather than continuing the stale PR #118 base.

1. `supabase/proposals/MANTIGO_GLOBAL_ADMIN_GUARDS.sql`
   - Replaces broad tenant-role checks in four platform-global MantiGO administrative/financial RPCs with the existing private-registry platform-admin helper.
   - Preserves `auth.uid()` actor binding and the existing transaction/business logic.
   - Requires ACTIVE + VERIFIED + AVAILABLE captain state before the open-ride feed returns ride/location data.
   - Pins each affected SECURITY DEFINER function to an empty `search_path`.
   - Keeps the proposal outside `supabase/migrations/`.

2. `supabase/proposals/SECURITY_DEFINER_SEARCH_PATH_HARDENING.sql`
   - Preserves the read-back function bodies and current authenticated-only ACL contract for four additional active SECURITY DEFINER functions.
   - Changes the function-level `search_path` to empty.
   - Remains a proposal, not an executable migration.

3. Static tests for both proposals are now part of `.github/workflows/source-verification.yml`.

## Verification boundary

Static source tests are necessary but not sufficient. Before any Production DDL:
- Recover and reconcile the full remote Production migration history (the latest read-only checkpoint reported 328 rows versus four tracked local migrations).
- Generate the migration through the Supabase CLI against the reconciled history.
- Apply only to isolated staging first.
- Run positive/negative tests for registry admin, tenant admin, anon, customer, captain state, and existing MantiGO flows.
- Read back function definitions, `proconfig`, ownership and effective ACLs.
- Obtain explicit approval for Production application.

## Next P0 work not included here

- Resolve Supabase Auth leaked-password protection being disabled, through the Auth configuration path after verification.
- Review the separate SMM first-admin bootstrap/cascade lifecycle audit and design its permanent one-time bootstrap latch. Do not test by deleting the current Production admin.
- Continue the broader P1 membership-to-business/branch authorization mapping and the legacy API-to-Supabase contract migration.

## Decision

`P0_SOURCE_CANDIDATE=READY_FOR_CI_REVIEW` only after the exact-head GitHub workflows pass.  
`P0_PRODUCTION_RELEASE=BLOCKED` pending migration reconciliation, isolated staging runtime tests, and explicit release approval.
