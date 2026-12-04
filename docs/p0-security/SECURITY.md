# Security Review

## Confirmed controls

- The current `catalog-admin` Edge Function validates the bearer token with `auth.getUser(token)`, rejects missing/anonymous users and loads active memberships for the verified `auth.uid()`.
- The current `catalog-admin` Edge Function checks business/branch scope and obtains platform-root status from the authenticated private registry RPC.
- The browser-importable Supabase client does not include a service-role key.
- The owner catalogue client mutation guard from PR #162 is CI-green.
- `private.review_registration_request_atomic` and `private.review_provider_onboarding_atomic` verify the actor against `private.platform_admins`.

## P0 business-owner assignment issue

The active deferred trigger `trg_assign_default_owner_to_unowned_business` calls a SECURITY DEFINER function with `search_path=public,auth`. If no active OWNER/BUSINESS_OWNER membership exists when the deferred trigger runs, the function looks up one fixed confirmed account by email and creates an ACTIVE BUSINESS_OWNER membership for that account.

This is reached by two real flows:
- `business-register` inserts an INACTIVE/PENDING business without an owner membership. The later atomic approval flow creates the requester's BUSINESS_OWNER membership, so the pending business does not need a temporary fixed owner.
- `private.review_provider_onboarding_atomic` creates an ACTIVE business, a provider profile with `owner_user_id`, and a SERVICE_PROVIDER membership in the same transaction. The trigger currently fails to use that provider owner and assigns the fixed account instead.

The proposed trigger replacement:
- preserves existing explicit owner memberships;
- skips inactive/pending registrations;
- uses `marketing_provider_profiles.owner_user_id` for provider-created businesses;
- raises `BUSINESS_OWNER_MEMBERSHIP_REQUIRED` for other active businesses without an explicit owner;
- pins `search_path` to empty and removes the fixed account lookup.

The replacement is proposal-only and has not been applied. Staging tests must prove both registration paths before promotion.

## P0 platform-admin registry mismatches

The current catalogue Edge Function uses the private platform-admin registry, but several other active surfaces still infer platform-root authority from SUPER_ADMIN membership metadata:
- Catalogue SECURITY DEFINER RPCs: `adjust_catalog_stock_backend`, `create_catalog_warehouse_backend`, `update_catalog_item_status_backend`, `upsert_catalog_item_backend`, `upsert_catalog_price_backend`, `upsert_catalog_settings_backend`, and `upsert_catalog_business_profile_backend`.
- Active `catalog-platform-admin` Edge Function version 25 reads active user memberships and derives platform admin from role + `permissions.scope=PLATFORM` + `full_control=true`, rather than querying the private registry.
- `business-register` also derives its `superAdmin` path from membership metadata.
- `approval-list` allows OWNER/ADMIN/SUPER_ADMIN tenant membership; tenant OWNER/ADMIN approval may be intentional, but SUPER_ADMIN must be reconciled with the platform registry contract.

Direct authenticated execution is enabled on several catalogue RPCs. Membership rows are not directly insertable/updatable/deletable by authenticated users, but registry consistency is still required and all role-assignment paths must be reviewed.

The combined `upsert_catalog_item_and_price_backend` SECURITY DEFINER RPC is directly executable by authenticated users although the corresponding Edge Function action is blocked at a release gate. Its body calls the separately guarded item and price RPCs, so it is not an unauthenticated bypass; however, it can bypass the Edge Function's intentional combined-operation release gate for an otherwise authorized caller. Verify callers, then close direct execution until the feature is formally released.

## Supabase security advisor findings

Read-only Production results on 2026-12-04:

- 1 SECURITY DEFINER function callable by `anon`: `get_mnty_targeted_advertisements(...)`. It returns only ACTIVE + APPROVED ads within the configured time window, filters by geography/ad space and clamps limit to 1–50. This appears to be an intentional public surface; verify rate-limit/abuse controls before changing access.
- 69 SECURITY DEFINER functions callable by `authenticated`; each requires function-body and caller review. This count is not a count of confirmed vulnerabilities.
- 92 anonymous-access policy warnings were reported by the advisor. A direct `pg_policies` inventory showed 19 policies explicitly listing `anon`: intentional public reads and explicit deny policies. The advisor count is not 92 exposed data tables.
- Leaked password protection is disabled in Auth; enabling it is an account-level change requiring owner approval.
- 10 tables have RLS enabled but no policies; ordinary Data API roles are default-denied unless another privileged path is used.

## Secret and environment notes

The browser client contains a publishable key and project URL fallbacks. The publishable key is not a service-role secret, but hardcoded defaults can conceal missing environment configuration. Removing fallbacks must wait until Pages/Vercel/preview environments have verified URL and publishable-key values.
