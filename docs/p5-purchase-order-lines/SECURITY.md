# Security

- Edge Functions require Bearer JWT and verify it with Supabase Auth.
- Anonymous sessions are rejected.
- Edge Functions use publishable/anon key plus caller JWT; no service-role key is read.
- SECURITY DEFINER functions use an empty search_path and schema-qualified objects.
- Actor scope is derived from auth.uid() and checked against active tenant/business/branch membership.
- PO lines can be added only on DRAFT POs by management/finance roles.
- Receiving requires APPROVED/POSTED PO and receiver membership in the warehouse branch.
- PO, line, warehouse, product, receipt, and stock scopes are checked.
- Conflicting idempotency payloads and over-receipt fail closed.

Not verified yet: live PostgreSQL RLS behavior, grants after migration, staging concurrency, penetration tests, and browser permissions.


PO header creation is limited to management/finance roles in the correct tenant/business/branch. Client totals are ignored. Submit and approve require at least one persisted line; approval is limited to owner/business-owner/admin.


Read access remains behind SECURITY DEFINER RPCs. List queries require active business membership and constrain branch visibility; detail queries verify the exact PO tenant/business and membership branch. Direct table access to PO headers and receipts remains denied.


Lifecycle audit events are append-only from the application surface: no direct table grants or policies are provided. Trusted SECURITY DEFINER RPCs write events; authenticated business members read them only through the tenant-scoped PO detail RPC.


- Branch scope is exact: a membership with `branch_id IS NULL` is limited to global-scope records; it does not implicitly authorize access to every branch. Branch-scoped purchase orders, lookup rows, warehouses, and receiving require matching branch scope. Catalog products may be global (`branch_id IS NULL`) or belong to the selected branch.
