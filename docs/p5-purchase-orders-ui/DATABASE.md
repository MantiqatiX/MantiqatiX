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

## Integrity gaps confirmed by live schema inspection
- There is no supplier/vendor table in `public`; `erp_purchase_orders.supplier_id` is not backed by a supplier foreign key. The current form accepts a text identifier. This is a known integrity gap, not a verified supplier integration.
- `chart_of_accounts`, `journal_entries`, and `general_ledger` were empty at inspection time. Current P5 receiving writes inventory/stock state only; no double-entry posting is part of the implemented receipt RPC.
- The existing `post_financial_journal_backend` checks balanced line totals and membership, but takes generic JSON payloads and does not provide a verified purchase-receipt idempotency boundary. A dedicated server-derived posting command is required before connecting P5 receipts to GL.
