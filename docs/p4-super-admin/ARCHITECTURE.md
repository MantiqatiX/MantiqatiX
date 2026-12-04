# P4 Super Admin — Architecture

## Component hierarchy

- `PublicDirectoryLanding`: actual GitHub Pages entry point; listens to Supabase Auth state and checks the private platform-admin registry.
- `PlatformAdminConsole`: isolated Arabic RTL administrative UI; never falls back to the legacy dashboard.
- `platformAdminConsoleClient.ts`: obtains the current session, revalidates the user through Supabase Auth, and sends a no-store authenticated request.
- `platform-admin-console/index.ts`: validates origin, method, bearer token, Auth identity, private registry membership, tenant allowlist, request body and action.
- `_shared/commands.mjs`: validates the business lifecycle command.
- `_shared/tenant-scope.mjs`: blocks explicit non-production and synthetic tenants.
- Supabase RPCs: perform privileged writes with independent private-registry checks and audit records.

## Data flow

1. Supabase Auth establishes the user identity.
2. The public Pages entry point calls `mnty_platform_admin_list_custom_roles()`; only a successful registry response enables the console entry.
3. The client revalidates the current access token and sends the request to the Edge Function.
4. The Edge Function calls `auth.getUser(token)` and invokes the registry RPC again for every request.
5. The function loads only active tenants named in the server-side `PLATFORM_ADMIN_TENANT_ALLOWLIST`.
6. Every returned tenant is checked for non-production markers, including `settings.environment` and `settings.synthetic_data_only`.
7. Read actions use explicit projections and tenant filters. Business subscriptions are resolved through businesses in the allowlist. Legal-document reads include global rows with NULL tenant_id plus rows scoped to the allowlisted tenants; allowlist IDs are syntax-validated before constructing this filter.
8. Business mutations first resolve the business inside the allowlist, then call the existing audited SECURITY DEFINER RPC. The Edge Function itself performs no direct table writes.

## API actions

| Action | Purpose | Mode |
|---|---|---|
| OVERVIEW | Aggregate counts | Read |
| LIST_BUSINESSES | Business directory | Read |
| LIST_USERS | Memberships joined to verified Auth contact fields | Read |
| LIST_SUBSCRIPTIONS | Business subscriptions | Read |
| LIST_CONTENT | Legal documents | Read |
| LIST_CATEGORIES | Global sectors and categories | Read |
| REPORTS | Recent audit events | Read |
| MANAGE_BUSINESS | Rename, deactivate, restore | Audited RPC |

All list endpoints use a fixed page size of 25 and a bounded page index. Request bodies are limited to 8 KiB.

## Failure handling

- Missing or invalid identity: 401/403.
- Missing/invalid tenant allowlist: fail closed.
- Test, demo, staging, preview or synthetic tenant in the allowlist: reject the request.
- Invalid content type, UTF-8, JSON or action: reject before database work.
- Backend exceptions are logged with allowlisted error codes; raw backend messages are not returned to clients.
- Client tab requests use a sequence guard so stale responses cannot overwrite a newer tab/page.

## Integration points

The module is integrated into the real public Pages entry point. Legacy role labels and the old unified admin dashboard are not used as platform-root proof. No alternate auth system or duplicate catalog is introduced.
