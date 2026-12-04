# Architecture

1. An authenticated manager submits a line to `erp-purchase-order-item`.
2. The Edge Function verifies the caller JWT and calls `add_purchase_order_item_backend`.
3. The RPC locks the DRAFT PO, verifies active tenant/business/branch membership and management role, validates the catalog item, inserts an immutable line, and derives the header total.
4. After approval, an authorized receiver submits a line-specific receipt to `erp-purchase-receive`.
5. `receive_purchase_order_item_backend` locks the PO and line, checks remaining ordered quantity, then writes receipt + received quantity + stock + inventory transaction atomically.

Data flow: `auth.uid()` → membership → PO → PO line → receipt → stock balance → inventory transaction.

Add-line API fields: `id, tenantId, businessId, purchaseOrderId, lineNumber, productId, orderedQuantity, unitCost`.

Receive API fields: `id, tenant_id, business_id, purchase_order_id, purchase_order_item_id, receipt_number, warehouse_id, product_id, received_quantity`. Receiving deliberately accepts no caller-supplied unit cost.


Header APIs:
- `POST /functions/v1/erp-purchase-order-create` creates a zero-total DRAFT header.
- `POST /functions/v1/erp-purchase-order-status` submits or approves a PO; both transitions require persisted lines and recalculate the total. Approval is restricted to OWNER/BUSINESS_OWNER/ADMIN.


Read APIs:
- `POST /functions/v1/erp-purchase-orders` returns a paginated, tenant/business/branch-scoped PO list.
- `POST /functions/v1/erp-purchase-order-detail` returns one PO header, its lines, and receipt history. Both use authenticated read RPCs because direct client table access is denied by Production RLS.


Audit event flow: each successful create/line-add/status/receipt RPC appends one `erp_purchase_order_events` row in the same database transaction. Idempotent retries do not duplicate events. PO detail returns the event stream.
