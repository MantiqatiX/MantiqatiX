# MantiqatiX P0 Security — Business and Branch Isolation

## Objective

Close tenant-to-business and business-to-branch authorization gaps, prevent cross-business Data API access, and ensure business ownership and platform-root privileges follow verified identity records.

## Scope

- Business and branch row visibility.
- Catalogue items, prices, options, settings, warehouses, stock and inventory transactions.
- Business credit accounts, billing periods and wallet read visibility.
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

The wallet tables currently contain no rows and do not have a verified owner_id-to-business/customer/partner mapping. The RLS proposal therefore permits wallet reads only to registered platform admins or tenant-wide financial administrators until that ownership contract is settled.

## Release gates

1. Review the six P0 SQL proposals in PR #167 against the current schema, policies, triggers and migration history.
2. Review the catalogue RPC registry proposal in PR #169 and the shared `mnty_can` / `mnty_active_membership` hardening in PR #170.
2. Run staging database tests with separate business and branch identities.
3. Verify public showcase and directory behavior remains intact.
4. Resolve remaining catalogue RPC platform-root checks and direct RPC release gates.
5. Verify pending registration, provider onboarding, legal CMS, credit and approval paths.
6. Define and test wallet owner-type authorization before wallet data is created.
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
