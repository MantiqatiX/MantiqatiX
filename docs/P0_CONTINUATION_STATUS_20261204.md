# P0 continuation status — 2026-12-04 (post-merge)

## Current mainline

- Repository: `MantiqaTiX/mantiqatiX`
- Branch: `main`
- Current main SHA at this checkpoint: `6196bed7f32bb974d8accc04ed0918d5c0e9a31f`
- PR #164 (explicit session signing secret), PR #217 (read-only Production security audit), PR #220 (continuation evidence), PR #221 (consolidated Production hardening/source recovery), and PR #222 (financial Edge Function CORS correction) are merged.
- PR #221 merge commit: `6cfa0721e07b8dd837ad003cafeb152d4c08a558`.
- PR #222 merge commit: `6196bed7f32bb974d8accc04ed0918d5c0e9a31f`.

## Mainline safeguards and source validation

The mainline `server.ts` retains fail-closed behavior:
- Refuses to start in `NODE_ENV=production` while the legacy local JSON runtime remains non-authoritative.
- Returns HTTP 410 for legacy whole-state routes `/api/production-state` and `/api/production/commit-all`.
- Returns HTTP 410 for legacy caller-selected role-token minting at `/api/auth/session-token`.
- Keeps `/api/auth/verify-token` as signature/expiry verification only.

PR #221 exact-head source verification and Pages PR build completed successfully. Its SQL files remain under `supabase/proposals/`; they are review proposals, not tracked migrations.

PR #222 exact-head source verification completed successfully (87 steps), including the new canonical-origin assertions for `post-financial-journal` and `settlement-create`, plus Deno type checks. Its Pages PR build also succeeded. PR #222 contains only Edge Function source/tests; it does not change the frontend bundle.

## Frontend deployment

The mainline Pages deployment for merge commit `6cfa0721e07b8dd837ad003cafeb152d4c08a558` completed successfully:
- Workflow run: https://github.com/MantiqaTiX/mantiqatiX/actions/runs/47280050382
- Build, deploy, canonical Pages URL smoke test, deployed 404 fallback smoke test, and deployed JavaScript/CSS asset verification all passed.
- Canonical site URL: https://mantiqatix.github.io/mantiqatiX/

PR #222 introduced no frontend changes, so it did not require a new Pages artifact. No claim is made here that the Supabase Edge Functions were deployed.

## Production Supabase evidence and blockers

The connected Production project remains the source of truth. The prior read-only audit found:
- 328 applied migration records versus 4 tracked SQL migration files on main.
- 45 active Edge Functions.
- 69 SECURITY DEFINER functions executable by authenticated.
- One anon-executable SECURITY DEFINER function (public targeted-advertisement read RPC).
- 92 anonymous-policy findings requiring per-table classification.
- 10 RLS-enabled tables without policies.
- Leaked-password protection disabled.

The live default-business-owner trigger remains enabled. Audit evidence found four active default-owner memberships spanning four businesses for one account not registered as a Platform Admin. The retirement proposal does not repair existing memberships; rightful ownership must be verified before changing them.

### Financial journal RPC ACL — explicit deployment block

A read-only query against Production confirmed that both `public.post_financial_journal(jsonb,jsonb)` and `public.post_financial_journal_backend(uuid,jsonb,jsonb)` are SECURITY DEFINER functions whose current ACL grants EXECUTE only to `postgres`, not `authenticated`. The merged Edge Function sources call these RPCs using the verified caller JWT. Therefore deploying the changed `financial-journal` or `post-financial-journal` Edge Functions before the proposed authenticated EXECUTE grants are applied and validated would leave those paths unable to invoke their RPCs. The grant proposal is still under `supabase/proposals/FINANCIAL_RPC_AUTHENTICATED_EXECUTION.sql`; it has not been applied to Production.

### Settlement authorization — explicit deployment block

The live `public.create_settlement_backend(varchar,varchar,varchar,varchar,numeric,numeric,numeric,numeric,varchar,varchar)` function is SECURITY DEFINER and its ACL currently grants EXECUTE only to `postgres` and `service_role`, not `authenticated`.

Its body calls `assert_financial_membership(p_tenant_id)`, which checks an active finance-capable membership for the caller in the supplied tenant. However, the function does not establish that the submitted beneficiary ID belongs to that tenant, and `settlement_transactions` has no beneficiary foreign key. Therefore do not grant authenticated EXECUTE or deploy `settlement-create` until a beneficiary-to-tenant ownership rule is implemented and verified for MERCHANT, PARTNER, and CAPTAIN.

### Deployment boundaries

- No Production SQL, GRANT/RLS changes, Auth configuration changes, or Supabase Edge Function deployments were performed in this continuation.
- PR #221 and #222 source merges do not imply that their Edge Functions or SQL proposals are active in Supabase Production.
- The Production migration provenance gap must be reconciled before applying new migrations.
- Payment/provider and finance changes still require isolated non-production PostgreSQL and provider integration tests.

## Release decision

- Frontend source: deployed to GitHub Pages; deployment smoke tests passed for the mainline release above.
- Edge Function source: security fixes merged and CI-validated; not deployed to Production.
- P0 authorization and tenant isolation: not fully verified.
- Database migration parity/recovery: blocked.
- Production Supabase SQL/Edge deployment: blocked.
- Overall Production readiness: **not certified**.
