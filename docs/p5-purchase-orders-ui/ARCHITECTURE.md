# P5 Purchase Orders — Architecture
## Module boundary
The workspace is mounted inside the existing merchant section of `UnifiedEnterpriseDashboard`. It does not introduce a parallel dashboard, state store, or authentication mechanism.

## Component map
- `UnifiedEnterpriseDashboard`: navigation entry and business/session context.
- `PurchaseOrdersWorkspace`: list, detail, draft creation, line entry, workflow transitions, and receipts.
- `purchaseOrderAccess.ts`: resolves a single exact business membership and maps known safe UI actions.
- `purchaseOrdersClient.ts`: caller-session verification and authenticated Edge Function invocation.

## Data flow
1. Read `AuthSession.supabaseMemberships`; select the active membership for the currently selected business.
2. Lookup calls use `erp-purchase-order-lookups`, which invokes `list_purchase_order_lookups_backend` for bounded product and warehouse projections under the exact membership scope.
3. List/detail calls: `erp-purchase-orders` and `erp-purchase-order-detail`.
4. Writes: `erp-purchase-order-create`, `erp-purchase-order-item`, `erp-purchase-order-status`, `erp-purchase-receive`.
5. Edge Functions validate the caller JWT and delegate to actor-bound PostgreSQL RPCs. The database remains the authorization and transaction authority.

## Integration contracts
The UI passes the tenant/business/branch context from the exact active membership. Server functions must re-check the membership; client-side checks only prevent confusing UI states. Mutations never write PO, receipt, stock-balance, or inventory-transaction tables directly.
