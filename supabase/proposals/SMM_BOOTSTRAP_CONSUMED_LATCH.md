# SMM first-admin bootstrap consumed latch — review proposal

**Status:** Source proposal only; not a Supabase migration and not deployed.  
**Base:** current `main` at `3a03af554f48c53e0472bb5200c736d86f7d2e14`.  
**Evidence:** `docs/PRODUCTION_SMM_BOOTSTRAP_CASCADE_AUDIT_20261203.md`.

## Defect being closed

The existing `auth.users` AFTER INSERT trigger calls `public.smm_bootstrap_first_admin()`. Its first-admin decision is based on `NOT EXISTS(public.smm_admins)`. Because `smm_admins.user_id` references `auth.users(id) ON DELETE CASCADE`, deleting the last administrator Auth user empties the registry and lets a later signup satisfy that condition.

This is a privileged lifecycle hazard, not an ordinary user's current ability to self-promote while the existing administrator row remains.

## Candidate design

`SMM_BOOTSTRAP_CONSUMED_LATCH.sql` replaces the bootstrap decision with a private singleton that is independent of Auth users and SMM administrator rows.

- It refuses initialization if the current SMM registry is unexpectedly empty, matching the read-only Production audit.
- It initializes the latch as consumed for the existing Production administrator.
- It does not use a foreign key to `auth.users` or `smm_admins`; Auth deletion cannot cascade to the latch.
- The trigger locks the singleton `FOR UPDATE`, fails closed when the latch is missing or consumed, and checks the registry again before any one-time insertion.
- The Auth trigger is not dropped or recreated. The function keeps `SECURITY DEFINER` and `SET search_path = ''`, with fully qualified relation references.
- Client roles cannot read or write the latch; direct function EXECUTE remains revoked from `PUBLIC`, `anon`, and `authenticated`.

For the audited Production state, the bootstrap stays permanently consumed. Fresh environments must use an explicitly controlled operator provisioning procedure; an empty registry must not silently authorize first-signup promotion.

## Static validation

Run:

```bash
node --test supabase/proposals/smm-bootstrap-consumed-latch.test.mjs
```

These source-contract tests do not replace a disposable PostgreSQL trigger test.

## Required isolated staging tests

1. Existing single-admin registry initializes with `bootstrap_consumed = true`.
2. Delete the last SMM admin Auth user; its registry row cascades, but the latch remains present and consumed.
3. Insert a subsequent ordinary Auth user; that user is not added to `smm_admins`.
4. A missing latch fails closed.
5. Concurrent test Auth inserts cannot produce multiple SMM admins.
6. A deliberate operator bootstrap path, if retained for a future empty installation, is explicit, permission-restricted, audited, one-time, and tested independently.
7. Verify trigger presence, function owner, `pg_proc.proconfig`, effective ACLs, private-schema/table ACLs and RLS after deployment.
8. Verify normal Auth signup and customer membership creation continue working.

## Release blockers

- Reconcile all 328 Production migration-history entries with source control. The original bootstrap/table-creation migration is not present in the current repository.
- Generate a migration using Supabase CLI only after obtaining the actual original function/table definitions and reviewing the exact diff.
- Test deletion, concurrent Auth inserts, and ordinary signup on an isolated staging branch.
- Obtain explicit Production release approval before applying anything.

No Production/DEMO Auth user, SMM row, schema, trigger, function, grant, RLS policy, or secret is modified by this proposal.
