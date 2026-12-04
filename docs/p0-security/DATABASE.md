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
- 1 active tenant-wide OWNER and 1 active tenant-wide ADMIN membership (business_id and branch_id both null); a tenant-wide MANAGER also exists but is not granted cross-business scope by the proposed helper.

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

Additional tenant-wide DML/read predicates exist on `advertisements`, `approval_requests`, `audit_logs`, `branches`, `commission_rules`, `commission_transactions`, `departments`, `financial_obligations`, `general_ledger`, `journal_entries`, `orders`, `order_status_history`, `refund_transactions`, `platform_feature_flags`, `warehouses` and `inventory_transactions`. A separate additive proposal adds business/branch restrictive guards while preserving each table's existing permissive policy and customer/public paths.

## Financial scope findings

- `credit_accounts_finance_read` and `credit_periods_finance_read` do not exclude branch-scoped memberships from business-level credit records. The RLS proposal adds restrictive business-wide guards.
- `wallet_accounts_finance_read` and `wallet_transactions_finance_read` currently authorize by tenant and finance role only, with no business/branch predicate.
- Both wallet tables currently contain 0 rows. `wallet_accounts.owner_type` is constrained to CUSTOMER, MERCHANT, PARTNER or SYSTEM, but `owner_id` has no verified FK or canonical mapping to businesses, customer identities or partner records.
- Until that owner mapping is confirmed, the proposal restricts wallet reads to registered platform admins or tenant-wide OWNER/ADMIN/FINANCE/ACCOUNTANT/FINANCE_MANAGER memberships with no business or branch scope. Business- and branch-scoped finance membership is denied rather than being given tenant-wide wallet visibility.

## Business ownership trigger

An active deferred constraint trigger, `trg_assign_default_owner_to_unowned_business`, runs after INSERT on `public.businesses`. Its current SECURITY DEFINER function uses `search_path=public,auth`, looks up one fixed confirmed account in `auth.users`, and inserts a `BUSINESS_OWNER` membership for that account if no active owner membership exists.

The current registration paths were inspected:
- `business-register` inserts an INACTIVE business with `approval_status=PENDING`, then inserts an approval request in a separate request.
- `private.review_business_approval_atomic` creates the requesting user's BUSINESS_OWNER membership on approval.
- `private.review_provider_onboarding_atomic` currently inserts an ACTIVE business before its provider profile and SERVICE_PROVIDER membership. Production's `legal_gate_business_activation()` is a BEFORE INSERT/UPDATE trigger that requires an owner membership, so this order fails before the deferred owner trigger can run. DEMO also enforces one membership per user/business/branch, including NULL branch IDs, so two separate owner/provider membership rows are not portable.

The proposal changes the trigger to skip inactive/pending registrations, derive provider ownership from the provider profile, and reject other active unowned business inserts.

## Legacy platform helper

The current `public.is_platform_admin()` function returns true for any ACTIVE membership with role ADMIN or SUPER_ADMIN, regardless of tenant/business/branch scope. It is called by several SECURITY DEFINER functions, including platform feature flags, legacy scope resolution, notifications, credit status and Indrive authorization helpers. A proposal makes it delegate to the registry-only helper.

## Existing supporting schema

- `user_memberships` includes `user_id`, `tenant_id`, `business_id`, `branch_id`, `role`, `permissions` and `status`.
- `businesses.id` is UUID and `businesses.tenant_id` is varchar.
- `branches` contains `tenant_id`, `business_id` and branch `id`.
- `catalog_items` contains tenant, business and branch identifiers.
- `catalog_item_prices` and `catalog_item_options` reference catalogue items.
- `warehouses`, `stock_balances` and `inventory_transactions` contain tenant/business/branch scope columns.
- `credit_accounts` and `credit_periods` are business-level and have no branch identifier.
- `advertisements`, `commission_rules`, `commission_transactions`, `financial_obligations`, `general_ledger` and `refund_transactions` have business identifiers but no branch identifier; the new proposal scopes these to business-wide membership and retains finance-role checks for ledger/commission/refund reads.
- `branches`, `departments`, `orders`, `order_status_history`, `approval_requests`, `audit_logs` and `journal_entries` carry branch/business identifiers; the new proposal adds row-specific branch checks and preserves requester/customer/assigned-partner reads where present.
- `platform_feature_flags` has nullable tenant/business/branch scope. Global rows remain readable according to the existing permissive policy; write operations are separately restricted to the private platform-admin registry.
- `wallet_accounts` and `wallet_transactions` are tenant-level; the owner mapping is not enforced by a foreign key.

## Migration status

Production reports 328 applied migrations, latest version `20261203195847`; DEMO reports 17 applied migrations and is not a one-to-one migration-history clone. DEMO additionally has `ux_user_memberships_user_business_branch_nullsafe`, which enforces one row per user/business/branch even when branch_id is NULL; Production's `uk_user_biz_branch` has ordinary NULL-distinct semantics. The provider-onboarding proposal uses one BUSINESS_OWNER membership with provider capability flags to satisfy the stricter invariant. All six SQL proposals remain unrecorded in Production migration history. They must not be applied until staging tests and migration-history reconciliation are complete.
