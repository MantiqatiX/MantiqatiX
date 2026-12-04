# Implementation Record

## Existing implementation

- Supabase Auth and active membership normalization are already present in the application.
- Owner catalogue reads and writes use the `catalog-admin` Edge Function.
- The Edge Function rejects missing/anonymous identity, loads active memberships for `auth.uid()`, validates tenant/business scope, and limits branch access.
- Platform-root verification in the Edge Function uses the authenticated registry RPC.
- The owner catalogue client mutation guard from PR #162 rejects read-only or incomplete workspace scope before sending a write request.

## New review proposal

- Added `supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.sql`.
- Added `supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.test.mjs`.
- The SQL adds restrictive policies rather than deleting existing policies.
- The public official-showcase business read path is explicitly preserved.
- The SQL is not in the migration directory and has not been applied.

## Deliberately not changed

- No Production database schema, policies, grants or functions.
- No Auth settings, secrets, Edge Function deployments or Storage rules.
- No frontend fallback or Supabase project configuration.
- No payment, wallet, ledger or order authorization paths.

## Remaining implementation

- Review and correct the catalogue RPC platform-root authorization mismatch.
- Extend the same business/branch scope model to remaining tenant-scoped tables after table-by-table policy review.
- Promote the SQL proposal to a versioned migration only after staging database tests and migration-history reconciliation.
