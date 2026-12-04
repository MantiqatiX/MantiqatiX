# P0 continuation status — 2026-12-04

## Current mainline

- Repository: `MantiqaTiX/mantiqatiX`
- Branch: `main`
- Main SHA at this checkpoint: `852c7c3570f9642fe4271b24e3fc72188d6d2653`
- PR #164 (explicit session signing secret) is merged.
- PR #217 (read-only Production security audit) is merged as `852c7c3570f9642fe4271b24e3fc72188d6d2653`.

## Mainline fail-closed safeguards observed

The current `server.ts`:
- Refuses to start in `NODE_ENV=production` while the legacy local JSON runtime remains non-authoritative.
- Returns HTTP 410 for legacy whole-state read/write routes `/api/production-state` and `/api/production/commit-all`.
- Returns HTTP 410 for legacy caller-selected role-token minting at `/api/auth/session-token`.
- Keeps `/api/auth/verify-token` as a signature/expiry verifier; it does not mint a token or grant a role.

The route-guard test `scripts/p0-legacy-route-guards.test.mjs` exists on main. The corresponding source-verification run passed on the route-guard source commit `4275804053c99307e0ead221791d1e44d054d18b`; current-main checks were cancelled by later concurrent commits, so do not represent that as an exact-main green run.

## PR #219 — consolidated security source recovery

PR: https://github.com/MantiqaTiX/mantiqatiX/pull/219

Head: `4ee8c7ae5c8c0a4e725f4e02e884287a6be03689`

Observed exact-head CI:
- Build: success.
- Source verification: success.
- Pages deploy job: skipped on the draft PR.

The source-verification job completed all 70 listed steps successfully, including:
- Catalogue branch-scope and registry authorization tests.
- MantiGO atomic payment proposal tests and webhook integration checks.
- Financial journal and settlement authenticated-RPC context checks.
- Business registration/approval registry authorization tests.
- Default business-owner trigger retirement proposal tests.
- Edge Function type checks for affected catalog, financial, settlement, MantiGO, Paymob and business approval paths.

**This is source/contract evidence only.** The SQL files in PR #219 are explicitly review proposals, not tracked migrations. No isolated PostgreSQL runtime test, Production migration, GRANT/RLS change, or Supabase Edge Function deployment was performed. PR #219 remains draft and must not be merged/deployed as a complete Production change until migration provenance, runtime compatibility, and security review are established.

## Important Production evidence retained

The connected Supabase Production project remains the source of truth for live database state. The previous read-only audit found:
- 328 applied migration records, versus 4 SQL migration files tracked on main.
- 45 active Edge Functions.
- 69 SECURITY DEFINER functions executable by authenticated.
- One anon-executable SECURITY DEFINER function, the public targeted-advertisement read RPC.
- 92 anonymous-policy findings requiring per-table classification.
- 10 RLS-enabled tables without policies.
- Leaked-password protection disabled.

The audit also confirmed the live default-business-owner trigger is enabled and has already created four active default-owner memberships spanning four businesses for one non-platform-admin account. The PR #219 proposal removes the trigger/function only; it does not repair existing memberships. Each affected business requires rightful-owner verification before any membership change.

## Deployment

For main SHA `852c7c3570f9642fe4271b24e3fc72188d6d2653`, the Pages build job was queued at the time of this checkpoint. Earlier mainline deployment jobs were cancelled by subsequent concurrent commits. A successful PR-branch Pages deployment is not proof of a successful deployment from main.

Do not report the current main release as deployed until the exact-main workflow completes successfully and the deployed site is checked.

## Release decision

- Source hardening on main: partial; session secret hardening and legacy-route fail-closed safeguards are present.
- P0 authorization and tenant isolation: not fully verified.
- Database migration parity: blocked.
- Production Supabase SQL/Edge deployment: not performed.
- Production readiness: not certified.
