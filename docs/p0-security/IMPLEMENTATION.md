# Implementation Record

## Existing implementation

- Supabase Auth and active membership normalization are present in the application.
- The current `catalog-admin` Edge Function verifies identity, active memberships, business/branch scope and private-registry platform-admin status.
- The owner catalogue client mutation guard from PR #162 rejects read-only or incomplete workspace scope before sending a write request.
- Business registration creates an INACTIVE/PENDING business and a separate approval request.
- The atomic business-approval function creates the requesting user's BUSINESS_OWNER membership when approved.
- Provider onboarding creates an ACTIVE business, provider profile with `owner_user_id`, and SERVICE_PROVIDER membership in one transaction.

## Source recovery and code changes

These active deployed Edge Functions were missing from the MantiqatiX repository and have been recovered from the active Supabase deployment as source snapshots:

- `catalog-platform-admin` v25
- `business-register` v10
- `approval-list` v4
- `business-approval` v7

On this branch:
- `catalog-platform-admin` now requires the private registry RPC before granting platform-root access; legacy SUPER_ADMIN membership metadata remains display/immutability metadata only.
- `business-register` now uses the private registry for its platform-admin path, validates an active tenant and validates a supplied/derived organization belongs to that tenant.
- `approval-list` now allows tenant-wide OWNER/ADMIN or a registered platform admin; business-scoped approvers do not list tenant-wide requests.
- `business-approval` source is tracked; its private database RPC hardening is supplied as a separate SQL proposal.

These Edge Function source changes are not deployed.

## SQL review proposals

- `supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.sql`
- `supabase/proposals/P0_BUSINESS_OWNER_ASSIGNMENT_HARDENING.sql`
- `supabase/proposals/P0_BUSINESS_APPROVAL_REGISTRY_AUTH_HARDENING.sql`

The RLS proposal adds restrictive policies without deleting existing policies and preserves public official-showcase reads.

The owner-assignment proposal removes the fixed-account fallback, skips inactive pending registrations, derives provider ownership from `marketing_provider_profiles.owner_user_id`, and fails closed for other active businesses lacking an explicit owner.

The approval proposal changes approval authority to tenant-wide OWNER/ADMIN or the private platform registry, ensures a requester receives BUSINESS_OWNER membership even if they already have a different membership, and retires only explicitly marked temporary owner memberships.

All SQL files are under `supabase/proposals/`, not the migration directory. None has been applied.

## Deliberately not changed

- No Production database schema, policies, triggers, grants or functions.
- No Auth settings, secrets, Edge Function deployments or Storage rules.
- No frontend fallback or Supabase project configuration.
- No payment, wallet, ledger or order authorization paths.

## Remaining implementation

- Reconcile and test all SQL proposals on staging.
- Resolve remaining catalogue RPC platform-root checks and the combined item+price RPC ACL.
- Review remaining tenant-scoped tables and SECURITY DEFINER functions.
- Promote SQL to versioned migrations and deploy Edge Functions only after exact-head CI, staging validation, rollback planning and explicit approval.
