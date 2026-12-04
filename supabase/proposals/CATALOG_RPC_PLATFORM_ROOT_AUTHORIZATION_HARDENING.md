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

The live `catalog-admin` Edge Function checks the private platform-admin registry. The database RPCs must enforce the same root-of-trust independently. The proposal also requires an explicit `is_anonymous=false` JWT claim for every authenticated path, matching the stricter guard already present in DEMO. The shared scope helper now mirrors `catalog-admin`'s server-side write checks: account restriction, catalog/module write flags, read-only state, active business status, catalogue freeze and frozen payment status.

## Proposed changes

1. Add an internal SECURITY INVOKER helper for registry-backed platform scope and tenant/business/branch scope.
2. Add a business-wide role resolver for profile/settings RPCs.
3. Replace seven live function bodies using their exact current Production definitions and preserve their signatures and existing ACLs.
4. Pin those SECURITY DEFINER functions to an empty `search_path`.
5. Enforce the disabled `ITEM_PRICE_UPSERT` action at the database ACL as well. `catalog-admin` returns HTTP 503 before the legacy combined RPC call; the proposal conditionally revokes PUBLIC, anon and authenticated execution for that exact Production signature so direct RPC callers cannot bypass the disable gate.

## DEMO transactional validation (rolled back)

- The proposal compiled against the DEMO schema inside an explicit transaction.
- A registered platform admin without a membership in the requested tenant passed the registry-only path.
- A forged `SUPER_ADMIN` membership without a private registry row was denied.
- A MANAGER was allowed only in the assigned branch; another branch and global warehouse scope were denied.
- Permission denials passed for `account_restricted`, `catalog=false`, `catalog_write=false`, `catalog_read_only=true`, `modules.CATALOG=false`, `view=false`, `write=false`, and a module action array without a write action. A `view+manage` array was allowed.
- Inactive business, `bizcatalog.isFrozen=true`, and `bizcatalog.paymentStatus='frozen'` were denied for tenant roles.
- Direct EXECUTE on both internal helpers was denied to `authenticated`; the seven active RPC ACLs remained available to `authenticated` and all seven had an empty `search_path`.
- The combined item+price RPC is absent in DEMO, so the guarded revoke is a no-op there. Production has the function and the proposal revokes PUBLIC/anon/authenticated execution, matching the Edge Function's existing early HTTP 503 guard.
- The transaction was rolled back; no test registry rows or forged memberships remain.

The DEMO function bodies are not identical to Production (the schema histories also differ). The proposal deliberately uses the inspected Production function bodies and adds strict non-anonymous and permission/state checks; this transactional check validates DDL compatibility and the new helper/ACL behavior, not full behavioral equivalence of every catalogue RPC. The combined item+price RPC is intentionally not created or re-enabled in DEMO; its database ACL is revoked in Production to match the existing Edge Function HTTP 503 guard. A Production-equivalent staging clone is still required before persistent application.

## Atomic business-profile wrapper dependency

The RC928 migration source `20261126010000_rc928_catalog_profile_promotional_gallery_atomic_write.sql` defines `upsert_catalog_business_profile_atomic_backend` as a SECURITY DEFINER wrapper with an empty `search_path`, a confirmed-user/non-anonymous guard, and an authenticated-only EXECUTE grant (PUBLIC and anon are revoked). It delegates the canonical business/profile write to `public.upsert_catalog_business_profile_backend(...)` before applying the locked JSONB metadata merge in the same transaction.

The Production migration reconciliation audit records the RC928 SQL as a byte-identical alias at live version `20261130214332`. The wrapper itself does not contain a separate tenant-role authorization predicate; its write authorization is inherited from the canonical backend RPC it invokes. Therefore this proposal hardens the wrapper's authorization transitively by replacing that inner RPC, without changing the wrapper body or its metadata-preservation contract.

**Required exact-head staging checks for the wrapper:** registered platform admin without tenant membership succeeds only through registry authority; forged tenant `SUPER_ADMIN` without registry entry is denied; branch-scoped OWNER/ADMIN and MANAGER remain bound to their branch; anonymous/missing identity is denied; and metadata merge/concurrency behavior remains intact. Re-confirm the live wrapper signature, owner, `search_path`, and ACL against the exact target before promotion. Source evidence: RC928 migration in `MantiqatiX/Manty` and the P1 live reconciliation report for the `20261130214332` alias.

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

The SQL remains under `supabase/proposals/`. Do not promote it into `supabase/migrations/` or apply it to Production/DEMO until migration provenance, staging authorization tests, rollback preparation and required approval are complete.

No live database, Auth, RLS, grants, Edge Function, secret, Storage, payment or deployment setting was changed by preparing this proposal.
