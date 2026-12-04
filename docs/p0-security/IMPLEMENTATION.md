# Implementation Record

## Existing implementation

- Supabase Auth and active membership normalization are already present in the application.
- The current `catalog-admin` Edge Function verifies identity, active memberships, business/branch scope and private-registry platform-admin status.
- The owner catalogue client mutation guard from PR #162 rejects read-only or incomplete workspace scope before sending a write request.
- Business registration creates an INACTIVE/PENDING business and a separate approval request.
- The atomic business-approval function creates the requesting user's BUSINESS_OWNER membership when the request is approved.
- Provider onboarding creates an ACTIVE business, provider profile with `owner_user_id`, and SERVICE_PROVIDER membership in one database transaction.

## New review proposals

- `supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.sql`
- `supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.test.mjs`
- `supabase/proposals/P0_BUSINESS_OWNER_ASSIGNMENT_HARDENING.sql`
- `supabase/proposals/P0_BUSINESS_OWNER_ASSIGNMENT_HARDENING.test.mjs`

The RLS proposal adds restrictive policies without deleting existing policies and preserves public official-showcase reads.

The owner-assignment proposal removes the fixed-account fallback, skips inactive pending business registrations, derives provider ownership from `marketing_provider_profiles.owner_user_id`, and fails closed for any other active business lacking an explicit owner.

Both SQL files are under `supabase/proposals/`, not the migration directory. Neither has been applied.

## Deliberately not changed

- No Production database schema, policies, triggers, grants or functions.
- No Auth settings, secrets, Edge Function deployments or Storage rules.
- No frontend fallback or Supabase project configuration.
- No payment, wallet, ledger or order authorization paths.

## Remaining implementation

- Reconcile and test both proposals on staging.
- Resolve catalogue RPC and legacy Edge Function platform-root authorization mismatches.
- Review remaining tenant-scoped tables after table-by-table policy inspection.
- Promote SQL to versioned migrations only after migration-history reconciliation and explicit approval.
