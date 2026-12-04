# Database

Additive objects:
- `public.erp_purchase_order_items`.
- Nullable `public.erp_purchase_receipts.purchase_order_item_id`.
- `add_purchase_order_item_backend(...)`.
- `receive_purchase_order_item_backend(...)`.

Constraints: tenant/business/PO/catalog foreign keys; unique PO line number; positive ordered quantity; received quantity between zero and ordered; non-negative unit cost.

Access: RLS enabled and forced on new table; direct privileges revoked from PUBLIC, anon, authenticated, and service_role; only actor-bound RPCs are granted to authenticated.

This SQL remains a proposal and was not applied to Production.
