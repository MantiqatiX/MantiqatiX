# MantiqatiX P0 Security — Business and Branch Isolation

## Objective

Close tenant-to-business and business-to-branch authorization gaps in the authenticated Supabase Data API while preserving public directory behavior and the existing Supabase identity model.

## Scope

- Business and branch row visibility.
- Catalogue items, prices, options and business catalogue settings.
- Warehouse, stock balance and inventory transaction access.
- Platform-root bypass only through the existing `public.mnty_is_registered_platform_admin()` registry helper.
- Additive restrictive RLS policy proposal and source-level regression tests.

## Current status

**Discovery completed; implementation is a review proposal only.** The SQL is intentionally stored under `supabase/proposals/`, not `supabase/migrations/`. It has not been applied to Production or any Supabase database.

## Evidence

The Production database inspection on 2026-12-04 found that several existing policies scope membership by `tenant_id` and `auth.uid()` but do not consistently bind rows to `business_id` or `branch_id`. The exact inventory and examples are in [DATABASE.md](./DATABASE.md).

The existing catalogue Edge Function performs server-side membership and branch checks, but direct PostgREST reads are also governed by table RLS. Both layers must enforce the same scope.

## Release gates

1. Review the SQL proposal against the current schema and every existing policy.
2. Reconcile the proposal with the tracked Production migration history.
3. Run database tests on a staging branch using separate business and branch identities.
4. Verify public showcase and directory behavior remains intact.
5. Resolve the catalog RPC platform-admin registry mismatch documented in [SECURITY.md](./SECURITY.md).
6. Obtain approval before promoting the proposal to a migration or applying it to Production.

## Documents

- [ARCHITECTURE](./ARCHITECTURE.md)
- [IMPLEMENTATION](./IMPLEMENTATION.md)
- [DATABASE](./DATABASE.md)
- [SECURITY](./SECURITY.md)
- [TESTING](./TESTING.md)
- [PRODUCTION-READINESS](./PRODUCTION-READINESS.md)
- [CHANGELOG](./CHANGELOG.md)
