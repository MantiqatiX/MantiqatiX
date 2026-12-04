# Financial RPC SECURITY DEFINER Search-Path Hardening

## Status: review proposal only — not applied

Read-only inspection of MANTIQATIX FINAL Production on 2026-12-04 found two SECURITY DEFINER functions using `search_path=public`:

| Function | Authenticated EXECUTE | anon EXECUTE | Owner |
|---|---:|---:|---|
| `assert_financial_membership(character varying)` | No | No | postgres |
| `preview_commission_backend(character varying,uuid,character varying,numeric)` | Yes | No | postgres |

The assertion helper validates `auth.uid()`, an active tenant membership and an allowed finance role. It is only executable by its owner; the authenticated commission-preview RPC invokes it internally. The preview RPC delegates authorization to this helper and uses schema-qualified public relations.

## Proposed change

- Pin both functions to `SET search_path TO ''`.
- Preserve their exact Production signatures and function bodies.
- Preserve existing owner and ACLs by using `CREATE OR REPLACE FUNCTION` without grant/owner changes.
- Do not change financial calculations, tenant checks, role mappings or API behavior.

## Validation before promotion

- Re-check exact signatures, ownership and ACLs against the target database.
- Confirm the helper remains non-callable by anon/authenticated directly.
- Confirm authenticated commission preview still requires the active finance membership.
- Run finance role-matrix tests and existing commission calculation tests.
- Review migration history and rollback procedure before any migration is promoted.

This SQL remains under `supabase/proposals/`. It is not a migration and has not been applied to Production or DEMO.
