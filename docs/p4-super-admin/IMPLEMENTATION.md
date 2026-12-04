# P4 Super Admin — Implementation Record

## Existing foundation retained

- Supabase Auth remains the identity source.
- `mnty_platform_admin_list_custom_roles()` remains the sole platform-root proof.
- Existing business-management RPC remains the write boundary for business lifecycle changes.
- Existing directory, membership, subscription, legal-document, taxonomy and audit tables remain the data sources.
- R7 admin UI is treated as historical reference only; its local/demo state and legacy mutation handlers are not reused as production authorization.

## Implemented in PR #157

- Isolated console entry in `PublicDirectoryLanding`.
- Session revalidation in `platformAdminConsoleClient.ts`.
- Server-side registry verification on every Edge Function request.
- Tenant allowlist and non-production tenant rejection.
- Read-only views for core platform administration domains.
- Business rename/deactivate/restore commands through an audited RPC.
- Bounded request parsing and pagination.
- User contact fields returned only when the corresponding email or phone is confirmed.
- Race-safe tab loading and membership-aware pagination.
- User view now includes membership IDs and tenant/business/branch scope.
- Legal-document overview/list queries include global documents with NULL tenant_id as well as tenant-scoped documents; tenant IDs are syntax-validated before use in the PostgREST OR filter.
- Static contract tests and focused tenant-isolation tests wired into source verification.

## Intentionally not implemented

- No client-side privileged table writes.
- No membership writes until the text-ID RPC proposal is reconciled and tested.
- No subscription, legal-content, taxonomy or commission mutations without dedicated root-gated RPC contracts.
- No deployment or production environment secret changes.

## Changed paths

- `src/components/admin/PlatformAdminConsole.tsx`
- `src/components/public/PublicDirectoryLanding.tsx`
- `src/lib/platformAdminConsoleClient.ts`
- `supabase/functions/platform-admin-console/index.ts`
- `supabase/functions/platform-admin-console/_shared/commands.mjs`
- `supabase/functions/platform-admin-console/_shared/tenant-scope.mjs`
- Associated Node tests, workflow checks, source-safety checks and release documentation.
