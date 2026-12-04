# P0 Catalogue SECURITY DEFINER RPC Registry Review

**Status: BLOCKED — read-only Production evidence; no SQL replacement has been applied.**

## Scope and evidence

Inspected the active Production project `MANTIQATIX FINAL` (ref `moyhiluyhjsujhwlyeuu`) on 2026-12-04 using read-only catalog queries against `pg_proc`, `pg_get_functiondef` and function ACLs.

The following seven SECURITY DEFINER catalogue RPCs are executable by `authenticated`, are not executable by `anon`, and still contain inline `SUPER_ADMIN` + `permissions.scope='PLATFORM'` + `permissions.full_control=true` membership checks. None calls `mnty_is_registered_platform_admin()`:

| Function | Authenticated EXECUTE | Anonymous EXECUTE | Legacy membership-root check |
|---|---:|---:|---:|
| `adjust_catalog_stock_backend` | Yes | No | Yes |
| `create_catalog_warehouse_backend` | Yes | No | Yes |
| `update_catalog_item_status_backend` | Yes | No | Yes |
| `upsert_catalog_item_backend` | Yes | No | Yes |
| `upsert_catalog_price_backend` | Yes | No | Yes |
| `upsert_catalog_settings_backend` | Yes | No | Yes |
| `upsert_catalog_business_profile_backend` | Yes | No | Yes |

A related wrapper, `upsert_catalog_business_profile_atomic_backend`, is also executable by `authenticated` and not by `anon`. It does not contain the legacy SUPER_ADMIN marker and does not call the registry helper; its authorization and downstream RPC call chain require a separate full-body review before any ACL or body change.

## Why this remains a P0 blocker

The existing `public.is_platform_admin()` compatibility helper proposal only changes callers that invoke that helper. It does not rewrite the inline membership predicates above. Consequently, changing the helper alone does not make these seven RPCs registry-only.

The root check is embedded inside a `SELECT ... FROM public.user_memberships` membership lookup. A safe patch must not simply replace the inner SUPER_ADMIN predicate with a registry function call: doing so would still require a matching membership row and can unintentionally constrain platform administrators to a particular tenant. The registry branch must be evaluated independently from tenant/business membership, while preserving the current business/branch authorization rules for ordinary members.

## Required remediation design

1. Capture and review each exact Production function body and its complete signature.
2. Preserve all current input validation, tenant/business/branch checks, row locking, item caps, idempotency, inventory integrity and public visibility behavior.
3. Separate platform-root authorization from the membership query and derive it only from `public.mnty_is_registered_platform_admin()`.
4. Keep ordinary business/branch roles constrained to their active membership and requested resource scope.
5. Verify no function grants are widened. Keep anon denied.
6. Add source-contract tests for every function and a DEMO rollback matrix for registered platform admin, tenant-wide owner/admin, business owner/admin, branch manager, staff, unrelated user and anonymous Auth.
7. Verify the Edge Function callers and release gates before changing any RPC ACL.
8. Reconcile the exact SQL against Production migration history and obtain explicit approval before promotion.

## Explicitly not done

- No Production function body, grant, RLS policy, migration, secret or Edge Function was changed.
- No SQL replacement is proposed in this document because the complete function bodies and their dependent call chains have not yet been reconciled into a safe, testable migration.
- The combined item+price RPC's direct authenticated grant is tracked separately; its Edge Function action remains intentionally release-gated.

## Next engineering task

Create a versioned, review-only catalogue RPC registry-hardening proposal using the exact inspected function definitions. The proposal must be independently tested before any deployment or migration.
