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
- The legacy `post_financial_journal` function does not validate account tenant ownership or balanced line totals.
- The newer backend validates account tenant and totals, but lacks business/branch/organization tenant validation and business/branch membership scope; it also has a broken default line-number expression and silently ignores primary-key conflicts.
- The journal tables do not have composite tenant foreign keys for these business/branch/organization references.

## Corrected source proposal

This PR:
1. Routes both financial Edge Function sources through the verified caller JWT and canonical Pages origin.
2. Routes `financial-journal` to `post_financial_journal_backend`; the legacy RPC remains postgres-only.
3. Requires a caller-supplied stable journal ID.
4. Adds empty search_path, explicit confirmed-user validation, tenant/business/branch/organization checks, scoped membership checks, account tenant checks, unique positive line numbers, and balanced non-empty lines.
5. Replaces silent conflict suppression with serialized, content-verified idempotent retries. Reused journal IDs with different payloads are rejected.
6. Grants authenticated EXECUTE only to the hardened backend RPC; the legacy RPC remains revoked from client/service roles.

## Deployment boundary

- SQL files are review proposals, not tracked migrations.
- No Production SQL, ACL, RLS, data, Auth, or Edge Function changes were performed.
- Do not deploy either financial Edge Function until both proposals are reviewed, replayed on a disposable Production-equivalent database, and tested with tenant/business/branch and idempotency role matrices.
- Do not grant authenticated or service_role execution to the legacy `post_financial_journal` RPC.
- Settlement remains separately blocked until beneficiary-to-tenant ownership is verified for MERCHANT, PARTNER, and CAPTAIN.
