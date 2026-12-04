# Security Review

## Confirmed controls

- The `catalog-admin` Edge Function validates the bearer token with `auth.getUser(token)` and rejects missing or anonymous users.
- Active memberships are loaded for the verified `auth.uid()`.
- Business and branch identifiers are checked before catalogue operations.
- Platform-root status in the Edge Function is derived from `mnty_platform_admin_list_custom_roles`, which checks `private.platform_admins`.
- The browser-importable Supabase client does not include a service-role key.
- Existing catalogue item + price combined mutation is blocked at the Edge Function release gate.

## P0 mismatch requiring resolution

Several exposed SECURITY DEFINER catalogue RPCs still infer platform-root scope from a `user_memberships` row with role `SUPER_ADMIN`, `scope=PLATFORM` and `full_control=true`. The Edge Function instead trusts the private platform-admin registry. Direct RPC invocation does not pass through the Edge Function's registry check.

Functions confirmed in the Production catalog include:

- `adjust_catalog_stock_backend`
- `create_catalog_warehouse_backend`
- `update_catalog_item_status_backend`
- `upsert_catalog_item_backend`
- `upsert_catalog_price_backend`
- `upsert_catalog_settings_backend`
- `upsert_catalog_business_profile_backend`

The legacy `upsert_catalog_item_and_price_backend` RPC is also callable by authenticated users even though the Edge Function action is intentionally disabled. The database-side release gate therefore needs separate review; the Edge Function 503 response alone does not disable direct PostgREST RPC invocation.

This is not fixed by the RLS proposal. A dedicated RPC authorization proposal must replace membership-derived platform-root checks with the registry helper and close unused/disabled direct RPC entry points. Each function must be reviewed with its exact signature, grants and callers before any ACL or function-body change.

## Supabase security advisor findings

Read-only Production security advisor results on 2026-12-04:

- 1 SECURITY DEFINER function callable by `anon`: `get_mnty_targeted_advertisements(...)`. Its definition is a bounded public ad-selection query: it returns only ACTIVE + APPROVED ads in the configured time window, optionally filters by geography/ad space, and clamps the result limit to 1–50. This appears to be an intentional public surface; do not revoke access without confirming product requirements and rate-limit/abuse controls.
- 69 SECURITY DEFINER functions callable by `authenticated`. Each requires function-body and caller review; the count is not a count of confirmed vulnerabilities.
- 92 anonymous-access policy warnings were reported by the advisor. A direct `pg_policies` inventory showed 19 policies explicitly listing `anon`: a mixture of intentional public reads (showcase businesses, published pages/products, active marketing listings, legal docs, brand assets and geographic areas) and explicit deny policies. The advisor count must not be interpreted as 92 exposed data tables; review effective permissive/restrictive combinations.
- Leaked password protection is disabled in Auth. This is an account-level Auth setting and requires an explicit operational decision.
- 10 tables have RLS enabled but no policies. These are default-deny for ordinary Data API roles unless another privileged access path is used; verify intended server-only use.

## Secret and environment notes

The browser client currently contains a publishable key and project URL fallbacks. The publishable key is not a service-role secret, but hardcoded defaults can conceal a missing environment configuration. Removing fallbacks must wait until all Pages/Vercel/preview environments have verified URL and publishable-key values.
