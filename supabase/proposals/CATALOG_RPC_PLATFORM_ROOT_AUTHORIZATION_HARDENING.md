# Catalogue RPC Platform-Root Authorization Hardening

## Status: review proposal only — not applied

Prepared from read-only inspection of **MANTIQATIX FINAL** on 2026-12-04 (PostgreSQL 17.6). This is not a migration and has not been executed on Production or DEMO.

## Confirmed Production evidence

Seven SECURITY DEFINER catalogue RPCs have authenticated EXECUTE and use tenant membership role/permission metadata as part of platform-root checks:

- `adjust_catalog_stock_backend`
- `create_catalog_warehouse_backend`
- `update_catalog_item_status_backend`
- `upsert_catalog_business_profile_backend`
- `upsert_catalog_item_backend`
- `upsert_catalog_price_backend`
- `upsert_catalog_settings_backend`

All seven currently use `search_path=public`. The legacy `upsert_catalog_item_and_price_backend` is also directly executable by `authenticated`, although the deployed `catalog-admin` Edge Function returns a disabled response before its old ITEM_PRICE_UPSERT RPC call. An Edge Function gate does not disable direct PostgREST RPC invocation.

The live `catalog-admin` Edge Function checks the private platform-admin registry. The database RPCs must enforce the same root-of-trust independently.

## Proposed changes

1. Add an internal SECURITY INVOKER helper for registry-backed platform scope and tenant/business/branch scope.
2. Add a business-wide role resolver for profile/settings RPCs.
3. Replace seven live function bodies using their exact current Production definitions and preserve their signatures and existing ACLs.
4. Pin those SECURITY DEFINER functions to an empty `search_path`.
5. Revoke PUBLIC, anon and authenticated execution from the disabled combined item+price RPC.

## Required staging validation

- Registered platform admin without a membership in the target tenant: registry-based access only.
- Tenant OWNER, BUSINESS_OWNER and ADMIN: limited to their own business and permitted branch scope.
- MANAGER: limited to the assigned branch.
- Forged SUPER_ADMIN membership metadata without a private registry record: denied platform-root access.
- Anonymous sessions: denied.
- Direct authenticated call to the disabled combined item+price RPC: denied.
- Existing catalog-admin Edge Function operations remain functional for authorized tenant roles.
- Inventory idempotency, warehouse scope, branch prices, item limits and publication gates remain unchanged.
- Re-check exact signatures, function ownership, ACLs, migration history and Supabase advisors.

## Release boundary

The SQL remains under `supabase/proposals/`. Do not promote it into `supabase/migrations/` or apply it to Production/DEMO until migration provenance, staging database tests, rollback preparation and required approval are complete.

No live database, Auth, RLS, grants, Edge Function, secret, Storage, payment or deployment setting was changed by preparing this proposal.
