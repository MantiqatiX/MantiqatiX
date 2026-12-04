# Architecture

## Authorization layers

1. **Supabase Auth** validates the caller identity. Anonymous Auth sessions are not treated as authenticated owner/admin identities.
2. **Membership layer** reads active `user_memberships` rows for the authenticated `auth.uid()`.
3. **Platform-root layer** uses `private.platform_admins` through the existing `public.mnty_is_registered_platform_admin()` helper. Role labels or permission JSON supplied by a tenant membership are not platform-root proof.
4. **RLS layer** limits direct Data API access to the caller's tenant, business and branch.
5. **Edge Function layer** performs request validation and repeats membership, tenant, business and branch checks before privileged service-side reads/writes.

## Proposed scope helper

`public.mnty_has_business_scope(tenant_id, business_id, row_branch_id, allow_global_branch, for_write)` is proposed as a SECURITY INVOKER SQL helper with an empty search path. It uses `auth.uid()`, active memberships and the registry-only platform helper.

- Business-wide memberships can access their business's branch rows.
- A tenant-wide OWNER membership (no business or branch) can access tenant businesses.
- Branch-scoped memberships are restricted to their branch.
- Branch-scoped catalogue readers may see explicitly global catalogue items and global prices.
- Branch-scoped warehouse and stock readers do not inherit access to global warehouses/stock.
- Write checks allow OWNER/BUSINESS_OWNER/ADMIN at business scope and MANAGER only for its assigned branch.
- Registered platform admins are resolved from the private registry helper.

## Data flow

```text
Browser
  -> Supabase Auth session
  -> PostgREST request
  -> RLS permissive policies
  -> RLS restrictive scope guard
  -> scoped row result

Owner mutation
  -> authenticated Edge Function
  -> auth.getUser(access_token)
  -> active membership + business + branch checks
  -> user-authenticated RPC
  -> SECURITY DEFINER database function
  -> row-scoped mutation
```

The RLS proposal does not replace Edge Function authorization. Both controls are required.
