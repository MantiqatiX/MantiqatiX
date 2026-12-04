# SMM First-Admin Bootstrap Latch Remediation — 2026-12-04

## Verified Production state

- `auth.users` has an AFTER INSERT trigger `trg_smm_bootstrap_admin` that invokes `public.smm_bootstrap_first_admin()`.
- The live function is SECURITY DEFINER, owner `postgres`, and currently uses `search_path=public`.
- Its current logic inserts the new Auth user into `public.smm_admins` whenever that table is empty.
- `smm_admins.user_id` is a primary key and has an FK to `auth.users(id) ON DELETE CASCADE`.
- The current `smm_admins` row count is 1. RLS denies client access, and direct EXECUTE on the trigger function is false for anon, authenticated and service_role.
- Therefore ordinary signups cannot currently self-promote while the row exists, but deleting the last SMM admin Auth identity cascades the registry to zero and reopens the first-signup promotion path.

## Proposed remediation

`supabase/proposals/P0_SMM_ADMIN_BOOTSTRAP_LATCH.sql` introduces a private singleton latch independent of Auth foreign keys. It is initialized as consumed for the current Production state. The trigger function performs an atomic compare-and-set from `consumed=false` to `true`; only that one successful transition can insert an SMM admin. A missing latch row fails closed. The function is hardened to an empty search_path and direct EXECUTE remains revoked.

The latch deliberately has no FK to `auth.users`, so deleting an Auth account cannot reset it. New environments must provision their first SMM admin through a separate, explicit administrative process rather than public signup bootstrap.

## Validation requirements before any migration

1. Run the proposal only in an isolated Supabase/PostgreSQL environment and inspect the resulting function owner, search_path, ACL, RLS and trigger binding.
2. With an isolated latch set to `consumed=false`, create two Auth users concurrently; exactly one may enter `smm_admins`.
3. Set the latch to consumed, delete the only test SMM admin Auth user, then create another Auth user; the new user must not be promoted.
4. Delete the latch row in an isolated environment and create an Auth user; the trigger must fail closed without inserting an admin.
5. Verify no client role can SELECT/INSERT/UPDATE/DELETE the latch or execute the trigger function directly.
6. Reconcile the missing original bootstrap migration source before applying any Production migration.

## Safety

The SQL file ends in `ROLLBACK;` and is proposal-only. No Production Auth user, SMM admin row, schema, RLS, grant, trigger, function or secret was changed.
