# Production read-only security recheck — 2026-12-04

**Environment:** Supabase project `MANTIQATIX FINAL` (`moyhiluyhjsujhwlyeuu`), PostgreSQL 17.6.1, `ACTIVE_HEALTHY`.
**Scope:** Read-only SQL, Supabase inventory/advisors, GitHub source and workflow evidence. No Production database, Auth, RLS, GRANT, Edge Function, Storage, secret, payment or customer data was changed.

## Production baseline

- Remote migration ledger: **328** records.
- Latest recorded migrations: `20261203195838 platform_admin_registry_boolean_guard` and `20261203195847 platform_admin_helper_registry_only`.
- The local repository migration source remains incomplete relative to the remote ledger; migration provenance and exact CLI reconciliation remain release blockers.
- The current Production Edge Function inventory includes 45 deployed functions (the full live list is available from Supabase; source tracking remains a separate reconciliation task).

## SECURITY DEFINER inventory

- **69** public SECURITY DEFINER functions are executable by `authenticated`.
- **1** public SECURITY DEFINER function is executable by `anon`: `get_mnty_targeted_advertisements(character varying, character varying, character varying, double precision, double precision, character varying, integer)`.
- The public advertisement function is a deliberate read-only delivery surface: it selects only ACTIVE + APPROVED + in-window advertisements, filters active Egyptian geographic targeting, returns only ad presentation fields, and clamps the result limit to 1–50. The underlying `advertisements`, `advertisement_target_locations`, and `platform_global_advertisements` tables do not grant direct SELECT to `anon`; `platform_geo_areas` exposes only active Egypt geo rows. Do not revoke this public contract without replacing the public ad-delivery path. Its empty `search_path` is already pinned.
- The 69 authenticated-callable functions are not all vulnerabilities. Each needs a per-function body, effective ACL, caller, identity binding, anonymous-session and tenant/business/branch review. Do not mass-revoke them.

## Confirmed high-priority RPC findings

### Disabled combined catalogue item+price route

Production contains `upsert_catalog_item_and_price_backend(...)` as SECURITY DEFINER, authenticated EXECUTE, `search_path=public`. The wrapper itself does not bind `auth.uid()` or membership; it delegates to `upsert_catalog_item_backend` and `upsert_catalog_price_backend`, which each perform their own legacy membership checks. The direct RPC remains callable by authorized authenticated users and can bypass the deployed `catalog-admin` Edge Function's disabled `ITEM_PRICE_UPSERT` action gate. This is a release-gate bypass even though the inner RPCs retain tenant membership checks. PR #169 contains a source-only proposal to conditionally revoke this exact wrapper signature; it is not applied to Production.

### Confirmed-user guard coverage

A read-only comparison found **40** authenticated-callable SECURITY DEFINER functions whose own definitions do not contain an explicit `auth.jwt()->>'is_anonymous' = 'false'` guard. Several bind a supplied actor ID to `auth.uid()` or check membership, but those checks alone do not distinguish a confirmed user from an anonymous Supabase Auth user. Examples requiring call-site and contract review include:

- MantiGO: `create_mantigo_ride_backend`, `create_mantigo_ride_backend_v2`, `create_mantigo_bid_backend`, `accept_mantigo_bid_backend`, `confirm_mantigo_cash_payment_backend`, `get_mantigo_captain_earnings_backend`, `update_mantigo_trip_status_backend`, `update_mantigo_captain_presence_backend`, `submit_mantigo_captain_application`, `list_mantigo_customer_rides_backend`, `list_mantigo_captain_rides_backend`, `list_open_mantigo_rides_backend`, `lock_mantigo_fare_backend`, and `match_mantigo_ride_backend`.
- Orders: `create_order_backend` and `update_order_status_backend`.
- Other flows: digital-page payment claim/finalize/release, job and medical appointment mutations, and selected helper functions.

A read-only count of `auth.users` currently reports **0 anonymous users** and 9 confirmed users. This is only an observed data count; it does not prove the Auth anonymous-sign-in setting is disabled. These functions need explicit confirmed-user hardening where the product contract requires confirmed accounts, followed by staging tests and client/Edge call-site verification.

## MantiGO ledger contract mismatch

The live `mantigo_financial_ledger` table has `gross_amount`, `commission_amount`, and `captain_net_amount`; it does not have `amount` or `captain_amount`.

Two authenticated SECURITY DEFINER RPCs still reference the absent legacy columns:
- `get_mantigo_admin_financial_report_backend` references `l.amount` and `l.captain_amount`. PR #180 now contains the corrected source proposal, but the proposal is not applied to Production.
- `get_mantigo_captain_earnings_backend` references the same absent legacy columns. PR #188 includes a source-only corrected definition using the live ledger columns and adds the confirmed-user guard.

Calls to these functions are expected to fail at runtime until the corrected definitions are applied through a reconciled, staging-validated migration. No ledger data was modified during this audit.

## Matrimony privacy finding

Production RLS currently permits every non-anonymous authenticated user to SELECT `matrimony_profiles`. The table contains direct and guardian contact phone columns. Existing `matrimony_profiles_select` is effectively a signed-in-session check, not an owner check. This is a P0 privacy exposure.

PR #184 proposes replacing profile SELECT with owner-or-registered-platform-root access, replacing legacy `is_platform_admin()` bypasses on requests/unlocks with the registry helper, and constraining contact-unlock visibility and insertion to the request parties and mutual-acceptance state. Its source verification and Pages build passed on the inspected head. Keep it in review until request-state mutation authority is also verified: current authenticated table grants include UPDATE on `matrimony_requests`, and the proposed party-scoped UPDATE policy does not itself implement a one-sided state-transition protocol. Map client call sites or move state transitions to a guarded RPC before declaring the entire matrimony lifecycle complete.

## Supabase advisor snapshot

Current warning counts:
- 1 anonymous-executable SECURITY DEFINER function (the bounded public ad function described above).
- 69 authenticated-executable SECURITY DEFINER functions.
- 92 anonymous-access policy findings; individual policies must be inspected because some are explicit deny/boundary policies and advisor labels alone are not sufficient evidence for mass changes.
- 1 leaked-password protection warning: Supabase Auth leaked-password protection is disabled. This requires the Auth configuration path; the available database tools cannot change this setting.
- Performance findings: 377 Auth RLS init-plan warnings and 28 multiple-permissive-policy warnings. Address in targeted performance batches after preserving access semantics.

## Business/branch proposal compatibility

A read-only Production schema check confirmed the tenant/business/branch columns referenced by the current P0 scope proposals exist on their target tables. Business IDs are UUIDs and branch IDs are varchar in the checked schema. Tables without branch columns (for example business-level credit, wallet and some commission/financial tables) must remain business-level and must not accidentally inherit branch-wide access. Wallet accounts have `owner_type` and `owner_id`, but `owner_id` has no FK to a canonical owner entity; Production currently has no wallet rows. Keep wallet visibility restricted until owner mapping is implemented and verified.

Production membership aggregates also show legacy scope gaps: one active MANAGER and one active EMPLOYEE are tenant-wide (business_id and branch_id are NULL). The restrictive scope proposal intentionally does not grant those roles tenant-wide access. They must be mapped to their correct business/branch before the proposal is applied, or their access will be denied. The live inventory also contains 7 business-scoped BUSINESS_OWNER memberships and 2 branch-scoped BUSINESS_OWNER memberships; those scopes must be preserved.

The separate default-owner trigger audit found 4 ACTIVE `auto_assigned_default_owner` memberships across 4 businesses, all attached to one user who is not in `private.platform_admins`. None of those businesses has another ACTIVE BUSINESS_OWNER/OWNER membership. PR #186 proposes retiring the trigger only; it deliberately does not rewrite existing membership data. Each rightful owner must be verified and mapped before those four memberships can be safely replaced or revoked.

The business/branch and tenant-wide RLS SQL files remain proposals. Prior transaction testing was performed on DEMO with rollback; no equivalent Production DDL test was run. Production application still requires a reconciled migration history, isolated staging clone, positive/negative role matrix, policy read-back, and explicit release approval.

## Release disposition

- Production SQL/Auth/RLS/GRANT/Edge deployment: unchanged.
- P0 business/branch RLS proposals: source-reviewed and DEMO-transaction-tested only.
- Catalogue root authorization proposal: PR #169 CI passed; not applied.
- MantiGO global-admin guard proposal: PR #180 merged into source; not applied.
- Matrimony privacy proposal: PR #184 remains under review.
- Leaked-password protection, full SECURITY DEFINER review, exact migration reconciliation, staging restore/rollback and P6 browser/mobile/payment acceptance remain release blockers.

**Do not interpret a green static CI or GitHub Pages build as Production release approval.**
