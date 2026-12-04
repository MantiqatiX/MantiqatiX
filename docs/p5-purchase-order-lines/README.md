# P5 — Purchase-order lines and bounded receiving

Source-only module addressing the missing purchase-order line-item control found in the Production inspection.

## Scope
- Append immutable product lines to DRAFT purchase orders.
- Derive header totals from persisted quantities, costs, tax, and discount.
- Receive against one specific PO line.
- Reject over-receipt.
- Derive receipt cost from the persisted PO line.
- Commit receipt, received quantity, stock balance, and inventory transaction in one PostgreSQL function transaction.
- Bind operations to authenticated actor, tenant, business, and branch.

## Source
- `supabase/proposals/P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql` — review proposal only.
- `supabase/functions/erp-purchase-order-item/index.ts` — add draft PO line.
- `supabase/functions/erp-purchase-receive/index.ts` — line-bound receiving.
- Contract tests beside the functions.

## Boundary
No Production SQL, grants, Edge Functions, data, or deployment changed. No purchasing UI is connected by this change; frontend integration remains outstanding.


This module also exposes authenticated PO header create and status endpoints. New headers start with a zero total; submit and approve require persisted lines and recalculate the total.


Added scoped read endpoints for paginated PO lists and a PO detail view containing header, line items, and receipt history. This is necessary because Production currently denies direct client reads from the PO header and receipt tables.


The lifecycle now writes append-only operational events for PO creation, line addition, submission, approval, and each successful receipt. Events are returned in the scoped PO detail response.
