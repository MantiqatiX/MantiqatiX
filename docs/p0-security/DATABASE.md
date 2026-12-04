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
- The absence of FORCE RLS is not by itself a confirmed vulnerability; it must be reviewed against table ownership, grants, service-role usage and the intended access path.

## Confirmed multi-business scope exposure

The active database contains:
- 10 businesses under 1 tenant.
- 34 active memberships.
- Memberships span 10 distinct business IDs and 2 distinct branch IDs.
- 1 active tenant-wide OWNER membership (business_id and branch_id both null).

This confirms that tenant scope is broader than business scope in the live data model. A membership policy that checks only tenant_id can include rows belonging to other businesses within the same tenant.

## Confirmed scope gaps in current policy predicates

The following current policies were found to use tenant membership checks without consistently matching the row's business or branch:

- `businesses_member_select`
- `branches_member_read`
- `catalog_items_member_read`
- `catalog_item_prices_member_read`
- `catalog_item_options_member_read`
- `catalog_business_settings_member_read`
- `warehouses_member_read`
- `stock_balances_member_read`
- `inventory_transactions_member_read`

Additional tenant-wide DML policy predicates were found on `businesses`, `branches`, `warehouses` and `inventory_transactions`.

The proposal uses restrictive policies so existing permissive policies remain in place but can no longer widen a caller beyond the caller's business/branch scope.

## Existing supporting schema

- `user_memberships` includes `user_id`, `tenant_id`, `business_id`, `branch_id`, `role`, `permissions` and `status`.
- `businesses.id` is UUID and `businesses.tenant_id` is varchar.
- `branches` contains `tenant_id`, `business_id` and branch `id`.
- `catalog_items` contains tenant, business and branch identifiers.
- `catalog_item_prices` and `catalog_item_options` reference catalogue items; the proposal joins through the parent item.
- `warehouses`, `stock_balances` and `inventory_transactions` contain tenant/business/branch scope columns.

## Migration status

The database reports 328 applied migrations, latest version `20261203195847`. The proposal is not recorded in Production migration history. It must not be applied until staging tests and migration-history reconciliation are complete.
