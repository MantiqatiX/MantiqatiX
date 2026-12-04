# Changelog

## 2026-12-04
- Added proposal for purchase-order line items and line-bound receiving.
- Added append-only draft PO line RPC and derived PO header totals.
- Added row-lock-based over-receipt prevention and receipt idempotency.
- Added atomic stock/receipt/transaction posting and authenticated Edge Functions.
- Added contract tests and CI checks.
- No Production schema, data, grants, or Edge Functions changed.

- Added secure PO header creation and submit/approve RPC proposals and authenticated Edge Functions.
- Header totals are server-derived; submit/approve require persisted PO lines.

- Hardened PO creation against concurrent duplicate order-number and idempotency-key races.

- Added tenant/business/branch-scoped paginated PO list and PO detail (header, lines, receipts) APIs.
- Kept direct table reads denied; exposed reads through authenticated RPCs only.

- Added append-only PO lifecycle events for create, line add, submit, approve, and receipt; exposed them through scoped PO detail.
