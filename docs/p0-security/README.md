# MantiqatiX P0 Security — Business and Branch Isolation

## Objective

Close tenant-to-business and business-to-branch authorization gaps, prevent cross-business Data API access, and ensure business ownership and platform-root privileges follow verified identity records.

## Scope

- Business and branch row visibility.
- Catalogue items, prices, options and business catalogue settings.
- Warehouse, stock balance, inventory transaction and business credit access.
- Platform-root authorization through the private platform-admin registry.
- Business owner assignment during registration and provider onboarding.
- Global legal CMS authorization.
- Source recovery for deployed Edge Functions missing from Git.
- Additive SQL review proposals and source-level regression tests.

## Current status

**Discovery completed; code changes are in a draft PR and SQL changes are review proposals only.** SQL is stored under `supabase/proposals/`, not `supabase/migrations/`. No SQL has been applied to Production or staging, and no Edge Function has been deployed from this branch.

## Evidence

Production inspection found tenant-only RLS predicates across business/branch-sensitive tables. The live database contains 10 businesses under one tenant and memberships across 10 distinct business IDs.

An active deferred trigger assigns unowned businesses to a fixed account. The legacy `public.is_platform_admin()` helper treats any active ADMIN/SUPER_ADMIN membership as platform admin. Several deployed Edge Functions also relied on membership metadata rather than the private registry. Missing deployed sources have been recovered into source control and updated on this branch.

## Release gates

1. Review all SQL proposals against the current schema, policies, triggers and migration history.
2. Run staging database tests with separate business and branch identities.
3. Verify public showcase and directory behavior remains intact.
4. Resolve remaining catalogue RPC platform-root checks and direct RPC release gates.
5. Verify pending registration, provider onboarding, legal CMS, credit and approval paths.
6. Define owner-type authorization for wallet accounts before wallet launch.
7. Run exact-head CI and staging integration tests.
8. Obtain approval before promoting SQL to migrations or deploying Edge Functions to Production.

## Documents

- [ARCHITECTURE](./ARCHITECTURE.md)
- [IMPLEMENTATION](./IMPLEMENTATION.md)
- [DATABASE](./DATABASE.md)
- [SECURITY](./SECURITY.md)
- [TESTING](./TESTING.md)
- [PRODUCTION-READINESS](./PRODUCTION-READINESS.md)
- [CHANGELOG](./CHANGELOG.md)
