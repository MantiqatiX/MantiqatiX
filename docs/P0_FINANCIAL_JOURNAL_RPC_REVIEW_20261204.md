# Production financial journal RPC review — 2026-12-04

## Live Production evidence

Read-only inspection confirms:
- `public.post_financial_journal(jsonb,jsonb)` is SECURITY DEFINER; EXECUTE is granted only to `postgres`.
- `public.post_financial_journal_backend(uuid,jsonb,jsonb)` is SECURITY DEFINER; EXECUTE is granted only to `postgres`.
- `service_role` and `authenticated` both lack EXECUTE on these RPCs.
- `public.create_settlement_backend(...)` is executable by `service_role`, but not `authenticated`.
- Deployed `financial-journal` is ACTIVE v4 and uses service-role credentials to call the legacy RPC; the live ACL denies that call.
- Deployed `post-financial-journal` is ACTIVE v4 and uses service-role credentials to call the backend RPC; the live ACL denies that call.
- Deployed finance Edge Function versions differ from the caller-JWT source on main; the deployed `post-financial-journal` also uses the legacy Pages origin.
- Both RPCs validate that chart accounts belong to the tenant and that debit/credit line totals balance. The legacy RPC delegates membership validation to `assert_financial_membership`; the newer backend checks `p_user_id = auth.uid()` and an active finance role.
- Neither RPC validates that the supplied business, branch, and organization references belong to the same tenant, and the newer backend does not enforce organization-/business-/branch-scoped memberships.
- Both RPCs use `search_path = public`, default omitted line numbers to `v_line_count+1` (the same value for every line), and silently ignore primary-key conflicts with `ON CONFLICT(id) DO NOTHING` rather than verifying idempotent retries.
- The live `journal_entries` BEFORE trigger validates line totals when status is POSTED, while the AFTER trigger writes general-ledger rows. Both RPCs insert the header directly as POSTED before inserting lines, so the BEFORE trigger sees zero lines and rejects the entry; their later manual ledger insert also conflicts with the trigger-owned posting path.
- Neither RPC explicitly rejects anonymous or missing `is_anonymous` JWT claims.
- The journal tables do not have composite tenant foreign keys for these business/branch/organization references.

## Corrected source proposal

This PR:
1. Routes both financial Edge Function sources through the verified caller JWT and canonical Pages origin.
2. Routes `financial-journal` to `post_financial_journal_backend`; the legacy RPC remains postgres-only.
3. Requires a caller-supplied stable journal ID.
4. Adds empty search_path, explicit confirmed-user validation, tenant/business/branch/organization checks, scoped membership checks, account tenant checks, unique positive line numbers, and balanced non-empty lines.
5. Replaces silent conflict suppression with serialized, content-verified idempotent retries. Reused journal IDs with different payloads are rejected.
6. Uses the live trigger-safe sequence: insert DRAFT header, insert lines, transition to POSTED; the BEFORE trigger validates the final totals and the AFTER trigger writes the general ledger exactly once.
7. Grants authenticated EXECUTE only to the hardened backend RPC; the legacy RPC remains revoked from client/service roles.

## DEMO validation

The revised SQL and ACL proposals were executed together inside a single DEMO transaction. A role-matrix DO-block passed: valid branch-scoped finance posting; cross-tenant business and branch rejection; business/branch membership enforcement; cross-tenant organization and account rejection; duplicate line-number rejection; explicit anonymous and missing-claim rejection; first post plus exact-content idempotent retry; conflicting replay rejection; and trigger-managed general-ledger creation. The live journal trigger sequence was exercised as DRAFT header → insert lines → transition to POSTED, allowing the BEFORE balance trigger and AFTER general-ledger trigger to run in the intended order.

After the final organization-scope and ledger-to-line reconciliation additions, a second transaction smoke test passed for branch-scoped posting, exact retry, trigger-owned ledger creation, default line numbering, and ledger-to-line reconciliation. After explicit ROLLBACK, read-back confirmed zero fixture users, tenants, journals, lines, or ledger rows, and the original DEMO function configuration and ACLs were restored. DEMO is not an exact Production-equivalent clone, so this remains non-production evidence, not final release approval.

## Deployment boundary

- SQL files are review proposals, not tracked migrations.
- No Production SQL, ACL, RLS, data, Auth, or Edge Function changes were performed.
- Do not deploy either financial Edge Function until both proposals are reviewed, replayed on a disposable Production-equivalent database, and tested with tenant/business/branch and idempotency role matrices.
- Do not grant authenticated or service_role execution to the legacy `post_financial_journal` RPC.
- Settlement remains separately blocked until beneficiary-to-tenant ownership is verified for MERCHANT, PARTNER, and CAPTAIN.
