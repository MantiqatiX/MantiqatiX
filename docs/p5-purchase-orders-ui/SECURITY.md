# P5 Purchase Orders — Security
- Membership resolution requires a matching `businessId`; a platform-level role alone is not sufficient.
- Ambiguous business memberships are blocked unless the session's active membership selects one unambiguously.
- The invocation adapter requires a current Supabase session and sends its access token only in the Authorization header.
- All purchase-order reads/writes use authenticated Edge Functions. The browser does not insert/update/delete purchase-order, receipt, stock, or inventory transaction rows.
- Product and warehouse queries include tenant and business filters; branch-scoped memberships additionally filter branch visibility.
- The UI hides approval from roles other than OWNER, BUSINESS_OWNER and ADMIN. The database RPC is still responsible for enforcing authorization.
- Order totals and receipt cost are server-derived; over-receipt and conflicting retries are rejected by server logic.

## Residual security gates
Real-user RLS isolation tests, deployed Edge Function authorization tests, branch cross-access tests, and end-to-end concurrency tests have not been run. UI guards are not evidence of database authorization.
