# P5 Purchase Orders — Security
- Membership resolution requires a matching `businessId`; a platform-level role alone is not sufficient.
- Ambiguous business memberships are blocked unless the session's active membership selects one unambiguously.
- The invocation adapter requires a current Supabase session and sends its access token only in the Authorization header.
- All purchase-order reads/writes use authenticated Edge Functions. The browser does not insert/update/delete purchase-order, receipt, stock, or inventory transaction rows.
- Product and warehouse lookup data is returned only through a caller-JWT Edge Function and a SECURITY DEFINER RPC that checks exact active tenant/business/branch membership. No SELECT grant is added to `catalog_items`, and the browser does not query `catalog_items` or `warehouses` directly.
- The UI hides approval from roles other than OWNER, BUSINESS_OWNER and ADMIN. The database RPC is still responsible for enforcing authorization.
- Order totals and receipt cost are server-derived; over-receipt and conflicting retries are rejected by server logic.
- The workspace clears order, detail, product and warehouse state on scope changes, ignores cancelled lookup responses, and remounts on business/membership/branch identity changes.
- Line and receipt request IDs remain stable until a successful response so a transient network failure can be retried with the same idempotency identity.

## Residual security gates
Real-user RLS isolation tests, deployed Edge Function authorization tests, branch cross-access tests, and end-to-end concurrency tests have not been run. UI guards are not evidence of database authorization.
