# Architecture

## Authorization layers

1. **Supabase Auth** validates the caller identity. Anonymous Auth sessions are not treated as authenticated owner/admin identities.
2. **Membership layer** reads active `user_memberships` rows for the authenticated `auth.uid()`.
3. **Platform-root layer** uses `private.platform_admins` through the existing `public.mnty_is_registered_platform_admin()` helper. The legacy `public.is_platform_admin()` compatibility helper is proposed to delegate only to that registry. Role labels or permission JSON supplied by a tenant membership are not platform-root proof.
4. **RLS layer** limits direct Data API access to the caller's tenant, business and branch, including business-level credit records.
5. **Edge Function layer** performs request validation and repeats membership, tenant, business and branch checks before privileged service-side reads/writes.
6. **Business ownership layer** assigns an owner only from an explicit owner membership or the provider profile's `owner_user_id`; pending registration remains unowned until approval.

## Proposed scope helper

`public.mnty_has_business_scope(tenant_id, business_id, row_branch_id, allow_global_branch, for_write)` is proposed as a SECURITY INVOKER SQL helper with an empty search path. It uses `auth.uid()`, active memberships and the registry-only platform helper.

- Business-wide memberships can access their business's branch rows.
- A tenant-wide OWNER membership (no business or branch) can access tenant businesses.
- Branch-scoped memberships are restricted to their branch.
- Branch-scoped catalogue readers may see explicitly global catalogue items and global prices.
- Branch-scoped warehouse and stock readers do not inherit access to global warehouses/stock.
- Business credit records without branch identifiers are limited to business-wide membership scope.
- Write checks allow OWNER/BUSINESS_OWNER/ADMIN at business scope and MANAGER only for its assigned branch.
- Registered platform admins are resolved from the private registry helper.

## Proposed business owner trigger

The deferred business trigger retains explicit owner memberships, skips INACTIVE/PENDING registration records, and resolves provider ownership from `marketing_provider_profiles.owner_user_id`. Any other ACTIVE business without an owner fails closed. This removes the fixed-account fallback while preserving the two inspected creation flows.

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
  -> ACTIVE business + provider profile + SERVICE_PROVIDER membership
  -> deferred trigger derives BUSINESS_OWNER from provider profile owner_user_id

Owner mutation
  -> authenticated Edge Function
  -> auth.getUser(access_token)
  -> active membership + business + branch checks
  -> user-authenticated RPC
  -> SECURITY DEFINER database function
  -> row-scoped mutation
```

The RLS proposal does not replace Edge Function authorization. Both controls are required. All SQL proposals remain review-only until staging tests and migration-history reconciliation pass.
