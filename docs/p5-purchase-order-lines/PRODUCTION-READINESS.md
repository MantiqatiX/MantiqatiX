# Production readiness

**BLOCKED — source proposal only.**

Before rollout:
1. Reconcile all 328 Production migration-ledger entries with source-controlled migrations.
2. Approve an isolated Supabase staging branch and cost.
3. Generate a CLI migration from reconciled history.
4. Apply only in staging.
5. Verify function owner, grants, RLS, and SECURITY DEFINER behavior.
6. Test duplicate/concurrent receipts, over-receipt, cross-tenant and wrong-branch attempts, unapproved PO, and injected failures.
7. Reconcile stock balances, inventory transactions, PO line received quantities, and receipt sums.
8. Build and test purchasing UI and responsive/accessibility states.
9. Obtain review and explicit release approval.

No Production deployment, migration, grant, or write was performed.


Staging must also test duplicate PO IDs, duplicate order numbers, branch-scoped create/submit, submission of an empty PO, and attempted approval by a non-admin role.


Before enabling the read APIs, staging tests must confirm branch-scoped users cannot list other branches, branch-null users can access only global scope unless explicitly authorized, and no direct SELECT grant/policy was accidentally opened on PO or receipt tables.


Staging must verify event append atomicity (force event insert failure and confirm the PO/stock mutation rolls back), no duplicate events on idempotent retries, and tenant/branch-scoped event reads.
