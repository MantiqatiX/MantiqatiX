# Database

Additive objects:
- `public.erp_purchase_order_items`.
- Nullable `public.erp_purchase_receipts.purchase_order_item_id`.
- `add_purchase_order_item_backend(...)`.
- `receive_purchase_order_item_backend(...)`.

Constraints: tenant/business/PO/catalog foreign keys; unique PO line number; positive ordered quantity; received quantity between zero and ordered; non-negative unit cost.

Access: RLS enabled and forced on new table; direct privileges revoked from PUBLIC, anon, authenticated, and service_role; only actor-bound RPCs are granted to authenticated.

This SQL remains a proposal and was not applied to Production.


`supabase/proposals/P5_PURCHASE_ORDER_HEADER_AUTHORITY.sql` replaces the existing header RPCs with actor-bound SECURITY DEFINER versions and authenticated-only execution grants. The legacy total argument is retained for signature compatibility but ignored.


`P5_PURCHASE_ORDER_READ_API.sql` adds `list_purchase_orders_backend` and `get_purchase_order_detail_backend`, with authenticated-only grants. These RPCs are the read boundary for PO headers, PO lines, and receipt history.


Apply `P5_PURCHASE_ORDER_AUDIT_EVENTS.sql` before the header, line/receiving, and read API proposals. It creates the append-only event table and indexes; the lifecycle RPCs then write events in the same transaction.
