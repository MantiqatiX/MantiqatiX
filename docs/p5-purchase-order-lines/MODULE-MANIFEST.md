# P5 module manifest

P5 currently includes secure purchase-order headers, append-only lines, bounded receiving, scoped read/lookups APIs, lifecycle audit events, and a connected merchant-dashboard workspace.

## SQL proposal application order

1. `P5_PURCHASE_ORDER_LOOKUP_API.sql` — scoped catalog and warehouse projections.
2. `P5_PURCHASE_ORDER_AUDIT_EVENTS.sql` — append-only lifecycle event table.
3. `P5_PURCHASE_ORDER_HEADER_AUTHORITY.sql` — header create and submit/approve authority.
4. `P5_PURCHASE_ORDER_LINES_AND_RECEIVING.sql` — immutable PO lines and atomic line-bound receiving.
5. `P5_PURCHASE_ORDER_READ_API.sql` — scoped paginated list and detail.

All five SQL files are review proposals, not applied migrations. Reconcile the 328-entry Production migration ledger and test on an isolated staging branch before converting or applying them.

## Included in source

- Five review-only SQL proposals.
- Seven caller-JWT Supabase Edge Functions: list, detail, create, status, add-line, receive, and lookups.
- Connected `PurchaseOrdersWorkspace` in the existing merchant dashboard.
- Membership/business/branch scope checks, role-aware approval, stable idempotency IDs, stale-scope clearing, and direct-table-access avoidance.
- SQL/Edge/client source-contract suites and a seven-function TypeScript syntax verifier.
- Architecture, implementation, database, security, testing, and production-readiness documentation.

## Not yet verified or included as a completed release capability

- Live staging migration/deployment and PostgreSQL integration results.
- Verified full-app build/typecheck and browser/mobile/accessibility E2E.
- Supplier master linkage and supplier/payables workflow.
- Balanced double-entry GL posting for purchase receipts.
- Concurrency/fault-injection, backup/restore, monitoring, rollback, and production deployment.

**Release status: BLOCKED / NOT CERTIFIED.** Source presence and UI integration do not prove that SQL or Edge Functions are deployed or that the workflow passes runtime tests.
