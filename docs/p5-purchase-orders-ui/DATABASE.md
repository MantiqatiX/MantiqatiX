# P5 Purchase Orders — Database
## Existing production read dependencies
- `public.catalog_items`: item identity, Arabic display name, SKU, tenant/business and optional branch scope.
- `public.warehouses`: warehouse identity, tenant/business, branch, name and active status.
- `public.user_memberships`: actor-to-tenant/business/branch membership context.

These tables are accessed through `list_purchase_order_lookups_backend`, exposed by `erp-purchase-order-lookups`. The RPC validates `auth.uid()`, active business membership, tenant/business equality and branch scope, then returns bounded display projections. The browser does not query either table directly. This avoids widening `authenticated` SELECT privileges; live inspection found no SELECT grant on `catalog_items`.

## Proposed P5 database dependencies
The PO workspace depends on the SQL proposal set in `supabase/proposals`:
1. `P5_PURCHASE_ORDER_LOOKUP_API.sql`
2. `P5_PURCHASE_ORDER_AUDIT_EVENTS.sql`
3. `P5_PURCHASE_ORDER_HEADER_AUTHORITY.sql`
4. `P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql`
5. `P5_PURCHASE_ORDER_READ_API.sql`

These proposals create/read the purchase order event and line structures and the RPCs behind the Edge Functions. They have not been applied to production. Do not convert them to production migrations until the 328-entry production migration history and current schema have been reconciled on isolated staging.
