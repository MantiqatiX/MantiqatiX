# Implementation

Production's previous `erp-purchase-receive` v4 made stock, receipt, and inventory-transaction writes as separate REST calls. The inspected schema had no `erp_purchase_order_items` table, so it could not compare received quantity with ordered quantity.

This proposal adds:
- PO line table with tenant/business/PO/product FKs and product snapshots.
- Nullable `purchase_order_item_id` on receipts for legacy compatibility.
- Append-only draft PO line RPC and derived PO totals.
- Atomic line-bound receiving RPC with over-receipt and idempotency controls.
- Two authenticated Edge Functions that use caller JWT and no service-role key.

Lines are immutable after creation in this iteration. No files under `external-vendor` were copied or modified.


The live header RPCs were inspected. The original create RPC trusted a caller-supplied total and allowed employee roles; the status RPC did not require PO lines. The companion proposal replaces them with actor-bound versions, zero-total draft creation, idempotency, line-required submit/approve, and server-derived totals. Authenticated Edge Functions expose these RPCs without service-role credentials.


Production inspection confirmed that `erp_purchase_orders` and `erp_purchase_receipts` have deny-all client RLS policies and no authenticated SELECT grants. Added scoped SECURITY DEFINER read RPCs and caller-JWT Edge Functions for paginated PO lists and detail (header + lines + receipts); no direct table access was opened.


Added an append-only `erp_purchase_order_events` table and wired all successful lifecycle mutations to append events transactionally. Direct table access is revoked; the scoped detail RPC is the read path. A failure to write the audit event rolls back the corresponding mutation.
