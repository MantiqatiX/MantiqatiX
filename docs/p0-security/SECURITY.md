# Security Review

## Confirmed controls

- The current `catalog-admin` Edge Function validates the bearer token with `auth.getUser(token)`, rejects missing/anonymous users and loads active memberships for the verified `auth.uid()`.
- The current `catalog-admin` Edge Function checks business/branch scope and obtains platform-root status from the authenticated private registry RPC.
- The browser-importable Supabase client does not include a service-role key.
- The owner catalogue client mutation guard from PR #162 is CI-green.
- `private.review_registration_request_atomic` and `private.review_provider_onboarding_atomic` verify the actor against `private.platform_admins`.

## Deployed Edge Function source recovery

The active deployed sources for `catalog-platform-admin` v25, `business-register` v10, `approval-list` v4, `business-approval` v7 and `legal-cms` v7 were missing from the GitHub repository. Their exact deployed source snapshots are now tracked under `supabase/functions/` on this branch.

The following source paths now use the private registry contract:
- `catalog-platform-admin`: registry RPC is the authority gate; SUPER_ADMIN membership metadata remains only for display and preventing edits to protected legacy accounts.
- `business-register`: the platform-admin path uses the registry; tenant must be ACTIVE; a supplied or inherited organization must belong to that tenant.
- `approval-list`: approval listing requires a tenant-wide OWNER/ADMIN membership or the registry; a business-scoped owner cannot list tenant-wide approvals.
- `business-branch-admin`: platform-root bypass uses the registry; the old membership-derived platform-root helper and tests were removed.
- `legal-cms`: global legal administration requires the registry or an explicit LEGAL_ADMIN membership in MNTY-PLATFORM with no business/branch scope.

The source snapshots and patches have not been deployed. The `business-approval` Edge Function authenticates the user and calls the private atomic approval RPC; the database-side authority change is proposed separately.

## P0 business-owner assignment issue

The active deferred trigger `trg_assign_default_owner_to_unowned_business` calls a SECURITY DEFINER function with `search_path=public,auth`. If no active OWNER/BUSINESS_OWNER membership exists when the deferred trigger runs, the function looks up one fixed confirmed account by email and creates an ACTIVE BUSINESS_OWNER membership for that account.

This is reached by two real flows:
- `business-register` inserts an INACTIVE/PENDING business without an owner membership. The later atomic approval flow creates the requester's BUSINESS_OWNER membership, so the pending business does not need a temporary fixed owner.
- `private.review_provider_onboarding_atomic` creates an ACTIVE business, a provider profile with `owner_user_id`, and a SERVICE_PROVIDER membership in the same transaction. The trigger currently fails to use that provider owner and assigns the fixed account instead.

The proposed trigger replacement preserves explicit owners, skips pending registrations, derives provider ownership from `marketing_provider_profiles.owner_user_id`, pins `search_path` to empty, and fails closed for other active businesses without an explicit owner.

A read-only inspection found a BEFORE-trigger ordering conflict: `legal_gate_business_activation()` checks owner membership during business INSERT/UPDATE, while the current provider RPC inserts ACTIVE before profile/membership. The deferred owner trigger cannot satisfy that earlier check. The new provider-onboarding proposal creates the business INACTIVE, then provider profile and one BUSINESS_OWNER membership carrying provider permission flags, and only then activates the business through the unchanged legal gate. DEMO also has a stricter null-safe membership unique index, so a second SERVICE_PROVIDER row is deliberately not created. The proposal remains review-only.

## P0 platform-admin authority

The current `public.is_platform_admin()` helper returns true for any ACTIVE `ADMIN` or `SUPER_ADMIN` membership, without checking the private registry or tenant/business/branch scope. It is used by multiple SECURITY DEFINER functions, including platform feature flag updates, legacy scope resolution, notifications, credit status and Indrive request/bid authorization.

The SQL proposal changes this compatibility helper to delegate only to `public.mnty_is_registered_platform_admin()`. It preserves the signature and grants while making platform-root authority registry-only. This proposal is not applied.

## Catalogue RPC registry mismatch and release gate

Several catalogue SECURITY DEFINER RPCs still infer platform-root scope from a `user_memberships` row with role `SUPER_ADMIN`, `scope=PLATFORM` and `full_control=true`:

- `adjust_catalog_stock_backend`
- `create_catalog_warehouse_backend`
- `update_catalog_item_status_backend`
- `upsert_catalog_item_backend`
- `upsert_catalog_price_backend`
- `upsert_catalog_settings_backend`
- `upsert_catalog_business_profile_backend`

Direct authenticated execution is enabled on these functions. Authenticated users cannot directly insert/update/delete `user_memberships`, but the registry contract still needs to be made consistent across all privileged paths.

The combined `upsert_catalog_item_and_price_backend` SECURITY DEFINER RPC is directly executable by authenticated users although the corresponding Edge Function action is blocked at a release gate. Its body calls separately guarded item and price RPCs, so this is not an unauthenticated bypass; however, an otherwise authorized caller can bypass the Edge Function's intentional combined-operation release gate. The live Production grant inventory confirms authenticated EXECUTE and no anon EXECUTE on this combined RPC. No ACL revocation proposal is currently present in this branch; caller inventory and exact grant review remain required before authoring/applying a revoke.

## Business approval authority

The deployed `business-approval` Edge Function authenticates the bearer token and passes the verified user ID to `private.review_business_approval_atomic`. The current database function accepts any OWNER/ADMIN/SUPER_ADMIN membership in the tenant, including business-scoped memberships, and does not check `private.platform_admins`.

The proposal changes this to tenant-wide OWNER/ADMIN or private platform registry, ensures an existing non-owner membership does not suppress BUSINESS_OWNER creation, and deactivates only legacy temporary memberships marked `auto_assigned_default_owner=true`.

## Global legal CMS authority

The deployed `legal-cms` v7 Edge Function accepted SUPER_ADMIN, ADMIN or LEGAL_ADMIN from any active membership without tenant/business/branch scope. The database helper `private.legal_is_admin` repeated the broad role check and is used by legal publish/update/suspend RPCs.

The source patch now accepts only the private platform registry or a LEGAL_ADMIN membership explicitly scoped to `MNTY-PLATFORM` with no business/branch. The SQL proposal applies the same rule inside `private.legal_is_admin`, preventing direct RPC callers from relying on a broader database check. Neither source nor SQL has been deployed.

## Financial scope

- Business-level credit accounts and billing periods have no branch_id. Existing RLS policies allow branch-scoped memberships to read them. The RLS proposal adds a business-wide scope guard.
- Wallet account and transaction policies currently authorize by tenant and finance role only. There are currently no wallet rows; `owner_type` is CUSTOMER, MERCHANT, PARTNER or SYSTEM, but the owner_id mapping is not verified.
- The RLS proposal now restricts wallet reads to registered platform admins or tenant-wide OWNER/ADMIN/FINANCE/ACCOUNTANT/FINANCE_MANAGER memberships with no business/branch scope. Business- and branch-scoped finance users are denied tenant-wide wallet visibility until a canonical owner mapping exists. No wallet data has been created or altered.
- A separate read-only DEMO schema check confirmed `wallet_accounts.owner_type` is constrained to CUSTOMER/MERCHANT/PARTNER/SYSTEM, while `owner_id` is a varchar with no foreign-key relationship to a canonical owner table. DEMO currently contains zero wallet rows.
- In DEMO, `create_wallet_transaction_backend`, `record_refund_backend` and `assert_financial_membership` are SECURITY DEFINER with `search_path=public, pg_temp`; EXECUTE is granted to `service_role` but not `anon` or `authenticated`. The shared financial helper checks an active tenant-level finance role but does not itself bind a wallet to an owner_type/owner_id, business or branch. This is not evidence of direct client RPC access; trusted Edge callers and Production parity must be reviewed before enabling wallet flows.
## Tenant-wide operational and financial RLS

Read-only Production policy inspection found tenant-only authorization on several business-sensitive tables beyond the original catalogue/warehouse set. The additive proposal `P0_TENANT_WIDE_TABLE_BUSINESS_SCOPE_HARDENING.sql` adds restrictive business/branch predicates to advertisements, approval requests, audit logs, branches, departments, commission rules/transactions, financial obligations, general ledger, journal entries, orders, order history, refunds and platform feature flags.

Important preservation rules:
- Requesters retain access to their own approval requests.
- Customers and assigned partners retain the existing order visibility path.
- Public ad delivery remains through the existing bounded public-ad RPC; no anonymous table policy is added.
- Global feature-flag rows remain readable under the existing policy; feature-flag writes require the private platform-admin registry.
- Audit inserts require `actor_user_id = auth.uid()`.
- Finance-role checks remain in place for commission, ledger and refund reads.

The shared scope helper now allows tenant-wide OWNER and ADMIN memberships with no business/branch assignment, but does not grant tenant-wide MANAGER cross-business access. This distinction is based on the active Production membership inventory, which contains one tenant-wide OWNER, one tenant-wide ADMIN and one tenant-wide MANAGER.

These changes were compiled and exercised inside an explicit DEMO transaction using branch-scoped MANAGER, STAFF and a temporary tenant-wide ADMIN membership. The transaction was rolled back. No Production schema or data was changed.

## Tenant-wide operational and financial RLS

Read-only Production policy inspection found tenant-only authorization on several business-sensitive tables beyond the original catalogue/warehouse set. The additive proposal `P0_TENANT_WIDE_TABLE_BUSINESS_SCOPE_HARDENING.sql` adds restrictive business/branch predicates to advertisements, approval requests, audit logs, branches, departments, commission rules/transactions, financial obligations, general ledger, journal entries, orders, order history, refunds and platform feature flags.

Preservation rules:
- Requesters retain access to their own approval requests.
- Customers and assigned partners retain the existing order visibility path.
- Public ad delivery remains through the existing bounded public-ad RPC; no anonymous table policy is added.
- Global feature-flag rows remain readable under existing policy; feature-flag writes require the private platform-admin registry.
- Audit inserts require `actor_user_id = auth.uid()`.
- Finance-role checks remain in place for commission, ledger and refund reads.

The shared scope helper allows tenant-wide OWNER and ADMIN memberships with no business/branch assignment, but does not grant tenant-wide MANAGER cross-business access. Production's active membership inventory includes one tenant-wide OWNER, one tenant-wide ADMIN and one tenant-wide MANAGER. The helper and new policies were compiled and exercised inside an explicit DEMO transaction using branch-scoped MANAGER, STAFF and a temporary tenant-wide ADMIN membership. The transaction was rolled back. No Production schema or data was changed.

## Legacy business-deactivation endpoint

The deployed `business-deactivate` v4 Edge Function verifies a user token but calls `deactivate_business` through a service-role client without forwarding the user JWT. The database RPC relies on `auth.uid()` and currently has no EXECUTE grant for either `authenticated` or `service_role`; the endpoint therefore appears fail-closed/nonfunctional. It also references the legacy `is_platform_admin()` helper. Do not grant it execution or deploy a replacement until it is redesigned with explicit business-wide authorization and an authenticated RPC contract.

## Supabase security advisor findings

Read-only Production results on 2026-12-04:

- 1 SECURITY DEFINER function callable by `anon`: `get_mnty_targeted_advertisements(...)`. It returns only ACTIVE + APPROVED ads within the configured time window, filters by geography/ad space and clamps limit to 1–50. This appears to be an intentional public surface; verify rate-limit/abuse controls before changing access.
- 69 SECURITY DEFINER functions callable by `authenticated`; each requires function-body and caller review. This count is not a count of confirmed vulnerabilities.
- 92 anonymous-access policy warnings were reported by the advisor. A direct `pg_policies` inventory showed 19 policies explicitly listing `anon`: intentional public reads and explicit deny policies. The advisor count is not 92 exposed data tables.
- Leaked password protection is disabled in Auth; enabling it is an account-level change requiring owner approval.
- 10 tables have RLS enabled but no policies; ordinary Data API roles are default-denied unless another privileged path is used.

## Secret and environment notes

The browser client contains a publishable key and project URL fallbacks. The publishable key is not a service-role secret, but hardcoded defaults can conceal missing environment configuration. Removing fallbacks must wait until Pages/Vercel/preview environments have verified URL and publishable-key values.
