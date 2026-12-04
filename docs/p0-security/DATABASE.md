# Database Findings

## Production project inspected

- Project: `MANTIQATIX FINAL`
- Project reference: `moyhiluyhjsujhwlyeuu`
- Database: PostgreSQL 17
- Status at inspection: `ACTIVE_HEALTHY`
- Inspection date: 2026-12-04
- Inspection mode: read-only; no DDL or data writes were performed.

## RLS inventory

- 0 public tables without RLS in the inspected inventory.
- 113 public tables with RLS and FORCE RLS.
- 25 public tables with RLS enabled but without FORCE RLS.
- The absence of FORCE RLS is not by itself a confirmed vulnerability; review it against ownership, grants and intended access paths.

## Confirmed multi-business scope exposure

The active database contains:
- 10 businesses under 1 tenant.
- 34 active memberships.
- Memberships span 10 distinct business IDs and 2 distinct branch IDs.
- 1 active tenant-wide OWNER membership (business_id and branch_id both null).

Tenant scope is therefore broader than business scope in the live data model. A policy that checks only tenant_id can include rows belonging to other businesses within the same tenant.

## Confirmed policy scope gaps

Current policies found to use tenant membership checks without consistently matching the row's business or branch:

- `businesses_member_select`
- `branches_member_read`
- `catalog_items_member_read`
- `catalog_item_prices_member_read`
- `catalog_item_options_member_read`
- `catalog_business_settings_member_read`
- `warehouses_member_read`
- `stock_balances_member_read`
- `inventory_transactions_member_read`

Additional tenant-wide DML policy predicates exist on `businesses`, `branches`, `warehouses` and `inventory_transactions`.

## Business ownership trigger

An active deferred constraint trigger, `trg_assign_default_owner_to_unowned_business`, runs after INSERT on `public.businesses`. Its current SECURITY DEFINER function uses `search_path=public,auth`, looks up one fixed confirmed account in `auth.users`, and inserts a `BUSINESS_OWNER` membership for that account if no active owner membership exists.

The current registration paths were inspected:
- `business-register` inserts an INACTIVE business with `approval_status=PENDING`, then inserts an approval request in a separate request.
- `private.review_business_approval_atomic` creates the requesting user's BUSINESS_OWNER membership on approval.
- `private.review_provider_onboarding_atomic` inserts an ACTIVE business, a provider profile containing `owner_user_id`, and a SERVICE_PROVIDER membership in the same transaction. The deferred trigger does not see a BUSINESS_OWNER membership and therefore uses the fixed-account fallback.

The proposal changes the trigger to skip inactive/pending registrations, derive provider ownership from the provider profile, and reject other active unowned business inserts.

## Existing supporting schema

- `user_memberships` includes `user_id`, `tenant_id`, `business_id`, `branch_id`, `role`, `permissions` and `status`.
- `businesses.id` is UUID and `businesses.tenant_id` is varchar.
- `branches` contains `tenant_id`, `business_id` and branch `id`.
- `catalog_items` contains tenant, business and branch identifiers.
- `catalog_item_prices` and `catalog_item_options` reference catalogue items.
- `warehouses`, `stock_balances` and `inventory_transactions` contain tenant/business/branch scope columns.

## Migration status

The database reports 328 applied migrations, latest version `20261203195847`. Both proposals are not recorded in Production migration history. They must not be applied until staging tests and migration-history reconciliation are complete.
