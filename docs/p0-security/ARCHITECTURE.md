# Architecture

## Authorization layers

1. **Supabase Auth** validates caller identity. Anonymous Auth sessions are not treated as authenticated owner/admin identities.
2. **Membership layer** reads active `user_memberships` rows for authenticated `auth.uid()`.
3. **Platform-root layer** uses `private.platform_admins` through `public.mnty_is_registered_platform_admin()`. Role labels or permission JSON on tenant memberships are not platform-root proof.
4. **RLS layer** limits direct Data API access to caller tenant, business and branch.
5. **Edge Function layer** validates requests and repeats membership, tenant, business and branch checks before privileged service-side reads/writes.
6. **Business ownership layer** assigns an owner only from an explicit owner membership or provider profile `owner_user_id`; pending registration remains unowned until approval.
7. **Financial read layer** restricts business credit data to business-wide memberships. Wallet records remain tenant-wide by schema, so reads are limited to tenant-wide financial roles or registered platform admins until `owner_id` is mapped to canonical business/customer/partner records.

## Proposed scope helper

`public.mnty_has_business_scope(tenant_id, business_id, row_branch_id, allow_global_branch, for_write)` is proposed as a SECURITY INVOKER SQL helper with an empty search path. It uses `auth.uid()`, active memberships and the registry-only platform helper.

- Business-wide memberships can access their business's branch rows.
- A tenant-wide OWNER membership (no business or branch) can access businesses in its tenant.
- Branch-scoped memberships are restricted to their branch.
- Branch-scoped catalogue readers may see explicitly global catalogue items and global prices.
- Branch-scoped warehouse and stock readers do not inherit access to global warehouses/stock.
- Write checks allow OWNER/BUSINESS_OWNER/ADMIN at business scope and MANAGER only for its assigned branch.
- Registered platform admins are resolved from the private registry helper.

## Proposed business owner trigger

The deferred business trigger retains explicit owner memberships, skips INACTIVE/PENDING registration records, resolves provider ownership from `marketing_provider_profiles.owner_user_id`, and fails closed for other ACTIVE businesses. A separate provider-onboarding RPC proposal fixes the BEFORE/AFTER trigger ordering: it creates the business INACTIVE, creates the provider profile and one canonical BUSINESS_OWNER membership with provider permission flags, then activates the business through the unchanged legal gate. This avoids duplicate membership rows and preserves legal validation.

## Data flow

```text
Browser
  -> Supabase Auth session
  -> PostgREST request
  -> RLS permissive policies
  -> RLS restrictive scope guard
  -> scoped row result

Business registration
  -> business-register (verified user)
  -> INACTIVE/PENDING business + approval request
  -> approval review
  -> requester BUSINESS_OWNER membership + business activation

Provider onboarding
  -> atomic provider approval
  -> INACTIVE business
  -> provider profile + one BUSINESS_OWNER membership with provider capability permissions
  -> business activation through the existing BEFORE legal gate
  -> deferred owner trigger preserves the explicit owner membership

Owner mutation
  -> authenticated Edge Function
  -> auth.getUser(access_token)
  -> active membership + business + branch checks
  -> user-authenticated RPC
  -> SECURITY DEFINER database function
  -> row-scoped mutation
```

The RLS and RPC proposals do not replace Edge Function authorization. Both controls are required. The seven catalogue RPCs are handled separately in PR #169; shared permission helpers are handled in PR #170. All SQL proposals remain review-only until staging tests and migration-history reconciliation pass.
