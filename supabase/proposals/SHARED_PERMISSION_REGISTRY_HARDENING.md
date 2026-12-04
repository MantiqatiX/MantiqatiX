# Shared Permission Helper Registry Alignment

## Status: review proposal only — not applied

Read-only Production inspection on 2026-12-04 found:

- `public.mnty_can(text, character varying, uuid, character varying)` is a SECURITY DEFINER function with `search_path=public, pg_temp`.
- It currently treats `user_memberships.role = SUPER_ADMIN` plus `permissions.scope=PLATFORM` and `full_control=true` as platform-root authority.
- `public.mnty_active_membership(...)` is also SECURITY DEFINER with `search_path=public, pg_temp`; it is self-filtered by `auth.uid()` but does not explicitly reject anonymous sessions.
- Both functions are executable by `authenticated`, not `anon`.
- No current RLS policy directly calls `mnty_can`; the inspected platform-admin policies call `mnty_can_platform_admin()`, which already delegates to the private registry.

## Proposal

1. Pin both SECURITY DEFINER functions to an empty `search_path`.
2. Explicitly reject anonymous sessions in `mnty_active_membership` and `mnty_can`.
3. Make `mnty_can` return platform-wide permissions only through `mnty_is_registered_platform_admin()`.
4. Exclude tenant `SUPER_ADMIN` rows from the ordinary tenant-permission branch, so editable role/permission metadata cannot impersonate platform-root authority.
5. Preserve all existing non-root role permission mappings and preserve the current authenticated-only execution contract.

## Validation required

- Registered platform admin receives platform-wide permission through the private registry, even without a tenant membership row.
- A non-registered user with forged `SUPER_ADMIN`, `scope=PLATFORM`, and `full_control=true` metadata does not receive platform-root permission.
- OWNER/BUSINESS_OWNER/ADMIN/MANAGER and other existing tenant roles retain their documented permission mappings.
- Anonymous session returns no memberships and no permissions.
- Other users' membership rows remain inaccessible.
- Exact function signatures, ownership and ACLs remain unchanged.
- Re-run Supabase security advisors and staging integration tests.

This proposal does not modify Production or DEMO and must not be applied until staging validation and migration-source reconciliation are complete.
