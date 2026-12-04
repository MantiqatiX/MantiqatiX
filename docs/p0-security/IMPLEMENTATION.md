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
2. `supabase/proposals/P0_TENANT_WIDE_TABLE_BUSINESS_SCOPE_HARDENING.sql`
3. `supabase/proposals/P0_BUSINESS_OWNER_ASSIGNMENT_HARDENING.sql`
4. `supabase/proposals/P0_PROVIDER_ONBOARDING_ACTIVATION_ORDER.sql`
5. `supabase/proposals/P0_BUSINESS_APPROVAL_REGISTRY_AUTH_HARDENING.sql`
6. `supabase/proposals/P0_LEGAL_CMS_REGISTRY_AUTH_HARDENING.sql`
7. `supabase/proposals/P0_PLATFORM_ADMIN_HELPER_REGISTRY_ONLY.sql`
8. `supabase/proposals/P0_CATALOG_DISABLED_RPC_ACL_HARDENING.sql`

The RLS proposals add restrictive business/branch policies without removing existing base policies. They cover businesses, branches, catalogue, warehouses, stock, inventory, business credit, advertisements, approvals, audit logs, departments, commission, ledger, journal, orders, order history, refunds and platform feature flags. Customer/assigned-partner order visibility and public official-showcase/ad delivery are preserved. Wallet visibility is limited to registered platform admins or tenant-wide financial administrators; wallet business/customer/partner ownership remains a separate release gate because the live schema has no verified owner_id mapping. The scope helper permits tenant-wide OWNER/ADMIN memberships while excluding tenant-wide MANAGER from cross-business access.

The owner-assignment proposal removes the fixed-account fallback, skips inactive pending registrations, derives provider ownership from `marketing_provider_profiles.owner_user_id`, and fails closed for other active businesses lacking an explicit owner.

The provider activation-order proposal addresses a separately verified conflict with `legal_gate_business_activation()`: it creates the business INACTIVE, inserts the provider profile and one canonical BUSINESS_OWNER membership with provider permissions, then updates the business to ACTIVE. It does not disable or bypass the legal gate. `LoginModal` now labels that single membership as both business owner and service provider based on the server-returned permission flags; this is display-only and does not authorize actions.

The business-approval proposal changes authority to tenant-wide OWNER/ADMIN or the private platform registry, ensures a requester receives BUSINESS_OWNER membership even if they already have a different membership, and retires only explicitly marked temporary owner memberships.

The legal CMS proposal restricts database-level legal administration to the private platform registry or an explicitly scoped platform LEGAL_ADMIN membership.

The platform helper proposal makes the legacy `public.is_platform_admin()` helper delegate only to `public.mnty_is_registered_platform_admin()`.

The combined item+price SECURITY DEFINER RPC remains an open release gate: the live Production grant inventory shows authenticated EXECUTE and the Edge Function action remains release-gated. No ACL revocation proposal is currently present in this branch; caller inventory and exact grant review are required before authoring/applying a revoke.

All seven SQL files are under `supabase/proposals/`, not the migration directory. None has been persistently applied. The business/branch RLS, tenant-wide table scope and provider activation-order proposals have been tested only inside rolled-back DEMO transactions; no Production DDL was executed.

## Deliberately not changed

- No Production database schema, policies, triggers, grants or functions.
- No Auth settings, secrets, Edge Function deployments or Storage rules.
- No frontend fallback or Supabase project configuration.
- No Production payment, wallet, ledger or order records were changed; the SQL proposal changes only read visibility.

## Catalogue RPC registry review

The read-only Production audit confirms seven authenticated SECURITY DEFINER catalogue RPCs still use inline SUPER_ADMIN membership metadata instead of the private platform-admin registry. The exact function names, grants and safe-remediation requirements are recorded in `docs/p0-security/CATALOG_RPC_REGISTRY_REVIEW.md`. A related atomic business-profile wrapper has authenticated EXECUTE and needs separate call-chain review. No catalogue RPC body or grant has been changed.

## Remaining implementation

- Reconcile Production (328 migrations) with DEMO (17 migrations) and complete staging tests for all seven SQL proposals.
- Resolve remaining catalogue RPC platform-root checks.
- Confirm callers and service-role grants for the combined item+price RPC before applying its revoke proposal.
- Define wallet owner-type scope before wallet accounts/transactions are populated; business-scoped finance is intentionally denied pending that contract.
- Review remaining tenant-scoped tables and SECURITY DEFINER functions.
- Promote SQL to versioned migrations and deploy Edge Functions only after exact-head CI, staging validation, rollback planning and explicit approval.
