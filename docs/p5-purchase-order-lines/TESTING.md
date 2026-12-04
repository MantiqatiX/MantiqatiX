# Testing

Run:
`node --test supabase/functions/erp-purchase-order-item/contract.test.mjs`
`node --test supabase/functions/erp-purchase-receive/contract.test.mjs`

Contract coverage includes schema constraints, RLS/privileges, SECURITY DEFINER/search_path, membership scope, PO state, line idempotency, derived totals, numeric bounds, over-receipt prevention, receipt idempotency, cost authority, atomic write ordering, and RPC-only Edge behavior.

Not executed: Deno check locally (Deno unavailable), PostgreSQL migration compilation/application, authenticated RLS integration, concurrency/fault injection, remote Edge tests, browser/mobile UI, and accessibility.


Contract tests also cover header idempotency, zero-total creation, role/scope checks, line-required submission and approval, and server-derived totals. CI type-checks both header Edge Functions.


`P5_PURCHASE_ORDER_READ_API.test.mjs` adds source-contract checks for pagination, tenant/business/branch scope, header/line/receipt aggregation, grants, and caller-JWT Edge behavior. The read Edge Functions are included in TypeScript syntax verification.


`P5_PURCHASE_ORDER_AUDIT_EVENTS.test.mjs` checks event table tenant/actor scope, RLS/privilege denial, event writes for all lifecycle transitions, and event inclusion in PO detail. It is included in `verify:source`.
