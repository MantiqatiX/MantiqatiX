# P5 module manifest

This module contains secure purchase-order header creation, append-only lines, line-bound receiving, scoped read APIs, and append-only lifecycle audit events.

## SQL proposal application order
1. `P5_PURCHASE_ORDER_AUDIT_EVENTS.sql`
2. `P5_PURCHASE_ORDER_HEADER_AUTHORITY.sql`
3. `P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql`
4. `P5_PURCHASE_ORDER_READ_API.sql`

All four are review proposals, not migrations. Reconcile the production migration ledger and test on an isolated staging branch before converting or applying them.

## Included
- Four review-only SQL proposals, including the append-only PO event table.
- Six authenticated Supabase Edge Functions.
- Five Node source-contract suites.
- TypeScript syntax verification script.
- Required module docs and reference-source review.

## Not included
Purchasing UI, supplier/payables accounting journal, live staging migration, browser E2E, accessibility, backup/restore, monitoring, or production deployment.
