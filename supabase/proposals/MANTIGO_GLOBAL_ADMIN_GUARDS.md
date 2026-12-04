# MantiGO global-admin authorization correction — review proposal

**Date:** 2026-12-03  
**Environment:** Supabase `MANTIQATIX FINAL` (`moyhiluyhjsujhwlyeuu`)  
**Production changes:** none. This proposal is outside `supabase/migrations/` and is not deployed.

## Read-only findings

Four authenticated SECURITY DEFINER functions expose platform-wide MantiGO operations but authorize using any ACTIVE membership with broad role labels rather than the private platform-admin registry:

| Function | Risk | Proposed authorization |
|---|---|---|
| `get_mantigo_admin_dashboard_backend` | Reads global ride and financial totals | `mnty_can_platform_admin()` |
| `get_mantigo_admin_financial_report_backend` | Reads global MantiGO ledger totals | `mnty_can_platform_admin()` |
| `expire_stale_mantigo_rides_backend` | Expires stale rides across the platform | `mnty_can_platform_admin()` |
| `settle_mantigo_captain_backend` | Creates settlements against platform ride ledger | `mnty_can_platform_admin()` |

The current `auth.uid()` actor binding remains. The registry-only helper resolves through `private.platform_admins`; migrations `20261203195838` and `20261203195847` are present in production history.

A separate privacy gap exists in `list_open_mantigo_rides_backend`: the supplied user ID is bound to `auth.uid()`, but no ACTIVE + VERIFIED + AVAILABLE captain profile is required before returning open ride and location details.

## Artifacts

- [MANTIGO_GLOBAL_ADMIN_GUARDS.sql](./MANTIGO_GLOBAL_ADMIN_GUARDS.sql) — proposed read-back SQL.
- [mantigo-global-admin-guards.test.mjs](./mantigo-global-admin-guards.test.mjs) — static regression tests.

Run: `node --test supabase/proposals/mantigo-global-admin-guards.test.mjs`.

Static tests do not replace runtime authorization testing.

## Schema reconciliation findings

The live Production and DEMO `mantigo_financial_ledger` schemas use `gross_amount`, `commission_amount`, and `captain_net_amount`. The financial-report proposal was corrected to use those exact columns and now rejects `p_to <= p_from`; the previous draft referenced nonexistent `amount` and `captain_amount` columns.

DEMO is not a Production clone: it has the dashboard and financial-report functions already using the registry helper and empty search_path, plus the captain availability guard; it does not currently contain the Production expiry/settlement RPCs. Do not overwrite DEMO's newer function bodies merely to test the Production proposal. Use a Production-equivalent isolated staging database after migration-history reconciliation.

## Required staging tests

1. Registered platform-admin: four administrative RPCs succeed.
2. Tenant OWNER, BUSINESS_OWNER, ADMIN, MANAGER, ACCOUNTANT, FINANCE_MANAGER and OPERATIONS not in the registry: four RPCs fail with `PLATFORM_ADMIN_REQUIRED`.
3. Anonymous: all five functions are non-executable.
4. Customer without captain profile: open ride RPC fails.
5. Captain without ACTIVE, VERIFIED, AVAILABLE state: open ride RPC fails.
6. ACTIVE + VERIFIED + AVAILABLE captain: open ride RPC returns open rides only; no customer phone number.
7. Regression: customer ride creation, customer-only cash confirmation, captain bidding and status transitions remain actor-bound.

## Separate financial-settlement blocker

The current `settle_mantigo_captain_backend` delegates to `create_settlement_and_post_journal` with beneficiary type `PARTNER`, `gross_amount`, `commission_amount`, and `captain_net_amount`. The generic settlement function validates both `gross = platform_fee + net + voucher` and, for PARTNER, `net + voucher = gross`. Those conditions cannot both hold when commission is nonzero. Production currently has zero MantiGO ledger rows, so this is a static logic finding, not an observed live settlement failure. Do not change settlement amounts or accounting entries without finance-owner approval. Track and resolve this separately before any real settlement.

The generic `create_settlement_and_post_journal` helper also uses `search_path=pg_catalog,public` and a tenant-role allowlist; it needs a separate security review. The one current registry admin has an active finance membership in `MNTY-PLATFORM`, which satisfies the helper's additional tenant membership check; this is an operational dependency for future platform admins.

## Release blocker

Production has **328 migration-history records** while the repository tracks only four migration SQL files. Do not guess a timestamp, repair history, or apply this proposal directly. Recover and reconcile remote history with Supabase CLI, create a CLI-generated migration, test on isolated staging, review the SQL diff, then obtain explicit production release approval.

**Status: P0 remediation prepared for review — not applied.** Production SQL, grants, Auth settings, Edge Functions, payments, rides, wallet balances and customer records were not modified.
