# Implementation

Production's previous `erp-purchase-receive` v4 made stock, receipt, and inventory-transaction writes as separate REST calls. The inspected schema had no `erp_purchase_order_items` table, so it could not compare received quantity with ordered quantity.

This proposal adds:
- PO line table with tenant/business/PO/product FKs and product snapshots.
- Nullable `purchase_order_item_id` on receipts for legacy compatibility.
- Append-only draft PO line RPC and derived PO totals.
- Atomic line-bound receiving RPC with over-receipt and idempotency controls.
- Two authenticated Edge Functions that use caller JWT and no service-role key.

Lines are immutable after creation in this iteration. No files under `external-vendor` were copied or modified.
