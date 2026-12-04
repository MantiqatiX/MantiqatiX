# MantiqatiX P0 Security — Business and Branch Isolation

## Objective

Close tenant-to-business and business-to-branch authorization gaps, prevent cross-business Data API access, and ensure business ownership is assigned to the actual business owner rather than a fixed account.

## Scope

- Business and branch row visibility.
- Catalogue items, prices, options and business catalogue settings.
- Warehouse, stock balance and inventory transaction access.
- Platform-root bypass only through the existing private platform-admin registry helper.
- Business owner assignment during registration and provider onboarding.
- Additive SQL review proposals and source-level regression tests.

## Current status

**Discovery completed; implementation is review proposals only.** SQL is intentionally stored under `supabase/proposals/`, not `supabase/migrations/`. It has not been applied to Production or any Supabase database.

## Evidence

Production inspection found tenant-only RLS predicates across business/branch-sensitive tables. The live database contains 10 businesses under one tenant and memberships across 10 distinct business IDs, confirming tenant scope is broader than business scope.

An active deferred trigger also assigns an unowned business to a fixed account. The business registration and provider onboarding paths were traced; see [SECURITY.md](./SECURITY.md).

## Release gates

1. Review both SQL proposals against the current schema and all existing policies/triggers.
2. Reconcile proposals with tracked Production migration history.
3. Run staging database tests with separate business and branch identities.
4. Verify public showcase and directory behavior remains intact.
5. Resolve catalogue and legacy platform-admin registry mismatches.
6. Verify pending registration and provider onboarding assign ownership correctly.
7. Obtain approval before promoting proposals to migrations or applying them to Production.

## Documents

- [ARCHITECTURE](./ARCHITECTURE.md)
- [IMPLEMENTATION](./IMPLEMENTATION.md)
- [DATABASE](./DATABASE.md)
- [SECURITY](./SECURITY.md)
- [TESTING](./TESTING.md)
- [PRODUCTION-READINESS](./PRODUCTION-READINESS.md)
- [CHANGELOG](./CHANGELOG.md)
