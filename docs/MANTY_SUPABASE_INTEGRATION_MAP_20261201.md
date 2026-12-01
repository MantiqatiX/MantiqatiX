# MantiqatiX ↔ Manty Supabase Integration Map

**Snapshot date:** 2026-12-01  
**Purpose:** Source-to-schema and API contract map for moving the legacy Google AI Studio R7 candidate onto the current MantiqatiX production contracts without creating parallel tables or overwriting existing data.

## Authority and scope

- Primary repository and public product: `MantiqatiX/mantiqatiX`.
- Supporting implementation and contract reference: `MantiqatiX/Manty`.
- Production Supabase project: `MANTIQATIX FINAL`.
- Verified project ref: `moyhiluyhjsujhwlyeuu`.
- Separate DEMO project: `lkijdgqanbqjudiducjt`.
- All Supabase observations below were read-only. No schema, rows, Auth users, JWT settings, RLS policies, Storage, Edge Functions, secrets, payments, wallets, or settlements were changed.

The legacy R7 `.data/production-live-db.json` and `src/data/seedData.ts` are not Production sources of truth. Do not sync them into Supabase. Do not create replacement tables for data already represented by current contracts.

## Verified project inventory

Read-only project inventory returned:

| Resource | Count / status |
|---|---:|
| Public schema tables | 138 |
| Applied migration records | 317 |
| Supabase Edge Functions | 43 |
| Tenants | 1 |
| Organizations | 1 |
| Branches | 10 |
| Active/inactive membership rows (all statuses) | 34 |
| Businesses | 10 |
| Catalog items | 49 |
| Catalog item price rows | 30 |
| Orders | 0 |
| Public directory listings | 965 |
| RLS enabled in returned public table inventory | 138 / 138 |

The counts are a point-in-time snapshot, not a guarantee that the same counts remain current.

## Existing data contracts

| MantiqatiX domain | Existing Production contract | Integration note |
|---|---|---|
| Tenant / organization | `tenants`, `organizations` | Tenant and organization identifiers are part of the data contract; do not infer them from a client role. |
| Branches | `branches` | Branch `id` is varchar; it is not interchangeable with business UUID. |
| Identity and memberships | Supabase Auth + `user_memberships` | Membership carries user, tenant, business, branch, role, status and permissions. Role is server-derived, never accepted from localStorage. |
| Businesses | `businesses` | UUID primary key, tenant, optional organization, status and JSON settings. Public showcase and catalog publication are distinct settings. |
| Public directory | `public_directory_listings` | 965 listings in the snapshot. This is not the same table as claimed/managed businesses. Preserve source and claim evidence; do not bulk-promote records into `businesses`. |
| Catalog products/services | `catalog_items` | UUID item ID; tenant/business/branch; `item_type`; Arabic/English names; status; metadata. |
| Price history | `catalog_item_prices` | Separate effective-dated, versioned prices; do not copy a legacy product price over history. |
| Options / variants | `catalog_item_options` | Separate option rows and deltas. |
| Catalog settings | `catalog_business_settings` and business settings JSON | Currency, delivery fee, tax inclusion and discounts already have a contract. |
| Orders | `orders`, `order_status_history` | Order UUID, tenant/business/branch/customer, status, authoritative totals, item snapshot, idempotency key and pricing snapshot fields. |
| Financial journal / wallets | `journal_entries`, `journal_entry_lines`, `general_ledger`, `wallet_accounts`, `wallet_transactions`, `commission_transactions`, `settlement_transactions`, `payment_events` | Use audited server-side functions/RPCs; do not expose direct client balance writes. |
| Marketing | `marketing_leads`, `marketing_projects`, `marketing_provider_profiles`, `marketing_services`, `advertisements`, `ad_spaces` | Reuse the existing marketing models instead of legacy local JSON arrays. |
| Bookings / notifications / support | `bookings`, `notifications`, `support_tickets`, `ticket_messages` | Keep tenant and identity scope enforced on the server/database. |

## Edge Function contracts to reuse

The functions below were inspected by reading their currently deployed source metadata. Function versions and configuration are the observed values on 2026-12-01.

| Function | Version | Gateway JWT setting | Verified behavior / intended integration |
|---|---:|---:|---|
| `public-catalog` | 13 | `verify_jwt=false` | Public GET/OPTIONS only. The function manually validates origin/method/UUID input, uses a server-side key, requires an active business and explicit `catalog_public_enabled`, selects an active branch, and filters item availability, public prices, stock and public contact fields. Read-only storefront contract. |
| `catalog-admin` | 24 | `verify_jwt=false` | Requires Bearer token in the handler, calls `auth.getUser`, rejects anonymous users, checks active `user_memberships`, and checks the private platform-admin registry via `mnty_can_platform_admin`. Uses tenant/business/branch scope. Supported actions observed: `BUSINESS_LIST`, `CATALOG_READ`, `BUSINESS_PROFILE_UPSERT`, `ITEM_STATUS_UPDATE`, `WAREHOUSE_CREATE`, `STOCK_ADJUST`, `ITEM_UPSERT`, `SETTINGS_UPSERT`. |
| `order-create` | 9 | `verify_jwt=true` | Requires verified non-anonymous Auth user and active customer or business membership; validates input and idempotency key; computes prices/tax server-side from catalog records; calls `create_order_backend` RPC with server-derived customer identity and pricing snapshot. |
| `business-register` | 10 | `verify_jwt=true` | Registration/onboarding entry point; verifies Auth identity and writes business/tenant-scoped data. Inspect its exact current payload before use. |
| `business-branch-admin` | 6 | `verify_jwt=true` | Authenticated branch-management entry point; membership-scoped. |
| `business-approval` | 7 | `verify_jwt=true` | Authenticated approval path; uses backend RPC. |
| `order-status-update` | 5 | `verify_jwt=true` | Authenticated status update path; uses backend RPC. |
| `payment-intent` | 9 | `verify_jwt=true` | Authenticated payment-intent flow; service-side Paymob credentials and order/tenant checks. |
| `subscription-payment-intent` | 5 | `verify_jwt=true` | Authenticated subscription payment-intent path with idempotency. |
| `settlement-create` | 6 | `verify_jwt=true` | Authenticated settlement creation path. |
| `legal-gate` | 5 | `verify_jwt=true` | Authenticated legal gating flow. |
| `legal-consent` | 4 | `verify_jwt=true` | Authenticated consent capture. |
| `business-deactivate` | 4 | `verify_jwt=true` | Authenticated business deactivation path. |

**Important distinction:** `verify_jwt=false` in the dashboard is not proof that a function is public-write. `catalog-admin` performs manual Bearer-token validation and membership/admin authorization in its handler. `public-catalog` is intentionally read-only and applies publication, branch, availability, price and contact filters. The frontend must follow the actual handler contract, not infer access from the gateway flag alone.

**Catalog price writes remain blocked:** deployed `catalog-admin` explicitly returns `503 CATALOG_PRICE_WRITES_TEMPORARILY_DISABLED` for price upsert actions pending RC486 Production verification. Do not wire price editing to this action or bypass the gate with direct table writes.

## R7-to-current integration order

1. **Public directory and storefront:** read `public_directory_listings` for the directory/claim workflow; use `public-catalog` for a business storefront. Do not turn the full directory into owned business records.
2. **Auth and roles:** implement Supabase Auth in the UI, then fetch the authenticated user's active `user_memberships`. Load root platform-admin authority using the current private registry contract; do not accept `role`, `businessId`, `tenantId` or permissions as trusted client assertions.
3. **Catalog administration:** call `catalog-admin` with Bearer token and explicit tenant/business/branch scope. Keep price edits disabled until the price-write release gate is cleared. Use the existing `catalog_items`, `catalog_item_prices`, `catalog_item_options` contracts.
4. **Orders:** use `order-create` and `order-status-update`. Do not trust client totals, commissions, customer identity, payment state or order status. Preserve idempotency keys and server pricing snapshots.
5. **Payments and subscriptions:** use `payment-intent`, `subscription-payment-intent`, and the approved webhook/settlement handlers; keep provider secrets exclusively in server-side function secrets.
6. **Finance and commissions:** use the current journal/commission/settlement functions and tables. Never recreate balances by writing wallet JSON, or allow a client-supplied actor role to authorize money movement.
7. **Marketing, ads and CRM:** map to existing marketing tables and audited function handlers after reviewing each handler's exact membership and row-level rules.

## Production security observations

The Supabase security issue snapshot returned **zero critical findings** and completed security checks, but warning-level findings still require triage:

- 1 `SECURITY DEFINER` function callable by `anon`: `get_mnty_targeted_advertisements(...)`. Review the function definition, accepted filters, output visibility and execute grants before any new consumer depends on it.
- 66 `SECURITY DEFINER` functions callable by `authenticated`. This is not proof that all 66 are exploitable; audit their function bodies for `auth.uid()`, membership/tenant checks, caller-controlled identity/role parameters and explicit grants.
- 92 anonymous-access policy findings. These include global and non-public schemas and may include explicit deny/guard policies; do not treat 92 as 92 confirmed public data exposures. Triage policies table-by-table.
- 1 Auth configuration warning: leaked-password protection is disabled. Track enabling it as a Supabase Auth security configuration task.
- 28 multiple-permissive-policy performance findings were also reported in the earlier all-issues snapshot.

Read-only policy inspection confirmed RLS is enabled on the core tables listed above. Examples include:
- Business manager writes require an active membership in the same tenant and an OWNER/ADMIN/MANAGER role.
- Branch manager writes are tenant-scoped; the special SUPER_ADMIN path requires platform scope and full-control permission.
- Catalog tables have non-anonymous membership read policies.
- Orders have customer-own, active-tenant member, provider-own-business and manager policies.

RLS enabled does not itself prove the policies are correct. Before enabling a role in the UI, add positive and negative tests for cross-tenant, cross-business and cross-branch access.

## Release gates and non-goals

- No migration or Edge Function deployment is authorized by this map.
- Do not add parallel `products`, `wallets`, `subscribers`, `customerAccounts` or local JSON production tables.
- Do not remove the R7 Production startup block until all runtime dependencies are migrated and exact-head positive/negative API tests pass.
- Do not activate login UI until Supabase Auth, membership lookup, session lifecycle and logout/revocation behavior are integrated.
- Do not enable catalog price writes until the current RC486 release verification is complete.
- Do not treat a successful frontend build as proof of database/API/tenant isolation readiness.

**Current decision:** `INTEGRATION_MAPPING=DOCUMENTED`; `R7_RUNTIME_MIGRATION=TODO`; `FULL_PRODUCTION_GATE=BLOCKED / NOT CERTIFIED`.
