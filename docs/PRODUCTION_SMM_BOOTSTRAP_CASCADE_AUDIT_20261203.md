# Production SMM First-Admin Bootstrap Cascade Audit — 2026-12-03

## Executive finding

A conditional first-admin re-bootstrap path remains in Production. It is not currently open to anonymous or ordinary authenticated SQL callers, because the current `public.smm_admins` table contains one row, has a restrictive deny policy for `anon`/`authenticated`, and the bootstrap trigger function's direct EXECUTE right has been revoked from `PUBLIC`, `anon` and `authenticated`.

However, the current trigger can promote the next Auth user to SMM Admin if the last row in `public.smm_admins` is removed. The table's `user_id` foreign key references `auth.users(id) ON DELETE CASCADE`, so deleting the sole SMM admin's Auth account also removes the sole admin-registry row. On the next Auth user INSERT, the trigger's `NOT EXISTS(smm_admins)` condition becomes true again.

This is a latent privilege-bootstrap lifecycle risk, not evidence that a new user can currently self-assign SMM Admin while the existing row remains.

## Production evidence (read-only, 2026-12-03)

- `public.smm_admins` row count: **1**.
- Table owner: `postgres`.
- RLS: enabled; restrictive policy `mnty_deny_unexposed_client_access` denies all commands for `anon` and `authenticated`.
- Direct DELETE privilege: false for `anon`, `authenticated`, and `service_role`; true for `postgres`.
- Foreign key: `smm_admins_user_id_fkey` — `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE`.
- Auth trigger: `trg_smm_bootstrap_admin AFTER INSERT ON auth.users` invokes `public.smm_bootstrap_first_admin()`.
- Function: `SECURITY DEFINER`, `search_path=public`; current function body inserts `new.id` into `public.smm_admins` whenever that table is empty.
- Direct function EXECUTE: `anon=false`, `authenticated=false`. The migration `20260927033925_harden_smm_bootstrap_trigger_execute_privilege` records a revoke from `PUBLIC, anon, authenticated`. Revoking direct EXECUTE does not disable the trigger invocation itself.
- Migration `20260927074210_harden_smm_table_api_privileges` revokes extra API privileges from SMM provider tables; it does not make the first-admin latch permanent.
- The current repository tree has no tracked SMM bootstrap source/migration. The live migration ledger contains only the two SMM hardening migrations above; the original bootstrap/table creation provenance was not found in tracked source or the matching migration statements inspected.

## Risk conditions

The issue requires a privileged Auth/database lifecycle event that deletes the final SMM admin identity (or another privileged operation that removes the final registry row). Ordinary users cannot delete from `smm_admins` directly. Once the table is empty, however, the next account creation can be promoted automatically by the Auth trigger.

This behavior can be triggered by an operator intentionally or accidentally deleting the only admin Auth user, or by a privileged service path that removes that Auth user. A normal new customer signup while the current admin row exists does not satisfy the bootstrap condition.

## Recommended remediation candidate

Do not rely on the existence of `smm_admins` rows as the one-time bootstrap state. Store a permanent one-time bootstrap-consumed latch in a private, independently retained table that is not foreign-key-cascaded when an Auth user is deleted.

Suggested design:
1. Add a singleton row in a private bootstrap-control table with `bootstrap_consumed` and `consumed_at`.
2. On migration into the current Production state, initialize it as consumed when at least one SMM admin row exists. For a new empty environment, initial bootstrap must be an explicitly controlled provisioning step, not an open first-signup race.
3. Rework the trigger function under `SECURITY DEFINER SET search_path = ''`, fully schema-qualified references, and a transaction-level advisory lock/row lock.
4. The trigger may create the initial admin only when the one-time latch is explicitly unconsumed; it must atomically mark the latch consumed and never clear it when an Auth user is deleted.
5. Prefer explicit operator-managed admin provisioning for future environments, or remove the automatic bootstrap trigger after confirming the existing admin recovery process.
6. Preserve RLS/API-deny boundaries and ensure no client role can read/write the private latch.

## Required tests before release

- Existing Production state (one admin row) initializes bootstrap as permanently consumed.
- Deleting the last SMM admin Auth user in an isolated test environment cascades the registry row but does not reset the latch.
- A subsequent new Auth user is not inserted into `smm_admins`.
- A fresh isolated environment can be bootstrapped only by the explicitly approved provisioning path.
- Concurrent first-user INSERT tests cannot create multiple SMM admins.
- `anon`, `authenticated`, and `service_role` cannot query/change the private latch or call the trigger function directly.
- The Auth trigger still supports normal customer membership creation without granting SMM administration.
- Re-run the full auth, role-isolation and trigger regression suites.

## Release boundary

No Production or DEMO data, Auth users, memberships, schema, trigger, function, grants, RLS policies, or secrets were changed during this audit. Do not apply a migration or delete/recreate any user to test this path in Production. The original SMM bootstrap migration provenance remains an explicit source-reconciliation task.

## Current candidate status — 2026-12-04

- Current-main Draft PR #148: https://github.com/MantiqatiX/mantiqatiX/pull/148
- Candidate files: `supabase/proposals/SMM_BOOTSTRAP_CONSUMED_LATCH.sql`, `supabase/proposals/smm-bootstrap-consumed-latch.test.mjs`, and `supabase/proposals/SMM_BOOTSTRAP_CONSUMED_LATCH.md`.
- The proposal initializes the private latch as consumed for the audited existing Production administrator, refuses initialization if the registry is unexpectedly empty, keeps the latch independent of Auth-user FKs, and locks it before any explicitly unconsumed bootstrap path.
- Exact-head Source Verification run `47221201466` passed; Pages build run `47221201582` passed, but the Pages deploy job was skipped for the PR.
- These are source/build checks only. The original bootstrap/table migration source is still not tracked, and the delete-last-admin / next-signup / concurrent-INSERT behavior has not been exercised on isolated PostgreSQL/Supabase staging.
- No Production or DEMO mutation has occurred. Keep PR #148 Draft until migration provenance, disposable-database tests and explicit release approvals are complete.
