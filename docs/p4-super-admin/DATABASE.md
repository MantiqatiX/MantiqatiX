# P4 Super Admin — Database Contract

## Production project inspected

- Supabase project ref: `moyhiluyhjsujhwlyeuu`.
- Database version observed: PostgreSQL 17.6.
- Inspection was read-only; no migration or SQL mutation was applied.

## Data surfaces

| Table | P4 usage | Scope |
|---|---|---|
| businesses | List and lifecycle action | tenant_id |
| user_memberships | User/membership list | tenant_id |
| business_subscriptions | Subscription list and count | business_id resolved from allowlisted businesses |
| legal_documents | Content list | Global rows (`tenant_id IS NULL`) plus explicitly allowlisted tenant rows |
| business_sectors | Taxonomy list | Global reference data |
| business_categories | Taxonomy list | Global reference data |
| audit_logs | Audit list and counts | tenant_id |

All seven inspected tables had both RLS enabled and FORCE ROW LEVEL SECURITY enabled. The Edge Function uses a server-side service client for the selected projections and therefore applies explicit tenant filters before returning data.

## Identity RPC

`public.mnty_platform_admin_list_custom_roles()` is SECURITY DEFINER with an empty search_path. It rejects missing/anonymous actors and checks `private.platform_admins.user_id = auth.uid()`. Its ACL grants EXECUTE to authenticated and not anon.

## Business lifecycle RPC

`public.mnty_platform_admin_manage_business(uuid,text,jsonb,text)` is SECURITY DEFINER with an empty search_path. It repeats the private-registry check, locks the target business, supports UPDATE/DEACTIVATE/RESTORE, and inserts an audit row. The Edge Function additionally verifies the target business belongs to its server-configured tenant allowlist before calling it.

## Membership identifier mismatch

Observed Production schema:
- All 9 legal documents observed in Production have `tenant_id IS NULL`; they are platform-global documents and must remain visible in the platform-root content view.
- `user_memberships.id` is varchar.
- 34 memberships were present at inspection.
- 18 IDs did not match UUID format.
- The deployed `mnty_platform_admin_manage_membership(uuid,text,text)` accepts UUID, so it is not a safe general-purpose contract for the current varchar key space.

A text-ID RPC proposal exists at `supabase/proposals/20261204_mnty_platform_admin_manage_membership_text.sql`. It has not been applied. The proposal requires source migration reconciliation, isolated positive/negative execution tests and review before it can become a migration.

## No database changes

No tables, columns, indexes, constraints, triggers, functions, RLS policies, grants or records were changed for this PR. The 328-entry migration ledger observation is a count only; it does not prove all historical migration source files are present in the repository.
