# Implementation Record

## Existing implementation

- Supabase Auth and active membership normalization are present in the application.
- The current `catalog-admin` Edge Function verifies identity, active memberships, business/branch scope and private-registry platform-admin status.
- The owner catalogue client mutation guard from PR #162 rejects read-only or incomplete workspace scope before sending a write request.
- Business registration creates an INACTIVE/PENDING business and a separate approval request.
- The atomic business-approval function creates the requesting user's BUSINESS_OWNER membership when approved.
- The current Production provider-onboarding RPC inserts an ACTIVE business before its profile and membership; this conflicts with the BEFORE legal activation trigger. A new review-only proposal reorders the transaction and creates one BUSINESS_OWNER membership carrying provider capabilities before activation.

## Source recovery and code changes

The active deployed sources for `catalog-platform-admin` v25, `business-register` v10, `approval-list` v4, `business-approval` v7 and `legal-cms` v7 were missing from the GitHub repository. Their exact deployed source snapshots are now tracked under `supabase/functions/` on this branch.

On this branch:
- `catalog-platform-admin` now requires the private registry RPC before granting platform-root access; legacy SUPER_ADMIN membership metadata remains display/immutability metadata only.
- `business-register` uses the private registry for its platform-admin path, validates an active tenant and validates a supplied/derived organization belongs to that tenant.
- `approval-list` allows tenant-wide OWNER/ADMIN or a registered platform admin; business-scoped approvers cannot list tenant-wide requests.
- Existing `business-branch-admin` now uses the private registry for platform-root bypass rather than SUPER_ADMIN membership metadata.
- `legal-cms` now requires the private registry or an explicitly scoped MNTY-PLATFORM LEGAL_ADMIN membership; generic tenant ADMIN/SUPER_ADMIN membership is not accepted.
- `business-approval` source is tracked; its private database RPC hardening is supplied as a separate SQL proposal.

These Edge Function source changes are not deployed.

## SQL review proposals

1. `supabase/proposals/P0_BUSINESS_BRANCH_RLS_SCOPE_HARDENING.sql`
2. `supabase/proposals/P0_BUSINESS_OWNER_ASSIGNMENT_HARDENING.sql`
3. `supabase/proposals/P0_BUSINESS_APPROVAL_REGISTRY_AUTH_HARDENING.sql`
4. `supabase/proposals/P0_LEGAL_CMS_REGISTRY_AUTH_HARDENING.sql`
5. `supabase/proposals/P0_PLATFORM_ADMIN_HELPER_REGISTRY_ONLY.sql`
6. `supabase/proposals/P0_PROVIDER_ONBOARDING_ACTIVATION_ORDER.sql`

The RLS proposal adds restrictive business/branch policies without removing existing base policies, preserves public official-showcase reads, scopes business credit records, and limits wallet visibility to platform admins or tenant-wide financial administrators. Wallet business/customer/partner ownership remains a separate release gate because the live schema has no verified owner_id mapping.

The owner-assignment proposal removes the fixed-account fallback, skips inactive pending registrations, derives provider ownership from `marketing_provider_profiles.owner_user_id`, and fails closed for other active businesses lacking an explicit owner.

The provider activation-order proposal addresses a separately verified conflict with `legal_gate_business_activation()`: it creates the business INACTIVE, inserts the provider profile and one canonical BUSINESS_OWNER membership with provider permissions, then updates the business to ACTIVE. It does not disable or bypass the legal gate. `LoginModal` now labels that single membership as both business owner and service provider based on the server-returned permission flags; this is display-only and does not authorize actions.

The business-approval proposal changes authority to tenant-wide OWNER/ADMIN or the private platform registry, ensures a requester receives BUSINESS_OWNER membership even if they already have a different membership, and retires only explicitly marked temporary owner memberships.

The legal CMS proposal restricts database-level legal administration to the private platform registry or an explicitly scoped platform LEGAL_ADMIN membership.

The platform helper proposal makes the legacy `public.is_platform_admin()` helper delegate only to `public.mnty_is_registered_platform_admin()`.

The canonical catalogue RPC authorization proposal is tracked separately in PR #169. It replaces platform-root membership metadata checks in seven active SECURITY DEFINER RPCs, pins their search_path, preserves active signatures/ACLs, and revokes PUBLIC/anon/authenticated execution from the disabled combined item+price RPC. Its exact-head Source Verification and Pages Build succeeded on `f28bd9be76766a71fbca1e1bfdba0d621de8a778`; staging validation remains pending.

The shared permission-helper proposal is tracked separately in PR #170. It hardens `mnty_can` and `mnty_active_membership` with registry-only platform-root checks, explicit anonymous rejection and an empty search_path. Its Pages Build succeeded; Source Verification was still in progress at the last check.

All six SQL files are under `supabase/proposals/`, not the migration directory. None has been persistently applied. The RLS scope and provider activation-order proposals have been tested only inside rolled-back DEMO transactions; no Production DDL was executed.

## Deliberately not changed

- No Production database schema, policies, triggers, grants or functions.
- No Auth settings, secrets, Edge Function deployments or Storage rules.
- No frontend fallback or Supabase project configuration.
- No Production payment, wallet, ledger or order records were changed; the SQL proposal changes only read visibility.

## Remaining implementation

- Reconcile Production (328 migrations) with DEMO (17 migrations) and complete staging tests for all six SQL proposals.
- Review and staging-test the canonical catalogue RPC proposal in PR #169, including direct-call denial for the disabled combined item+price RPC.
- Review and staging-test the shared permission helper proposal in PR #170.
- Define wallet owner-type scope before wallet accounts/transactions are populated; business-scoped finance is intentionally denied pending that contract.
- Review remaining tenant-scoped tables and SECURITY DEFINER functions.
- Promote SQL to versioned migrations and deploy Edge Functions only after exact-head CI, staging validation, rollback planning and explicit approval.
