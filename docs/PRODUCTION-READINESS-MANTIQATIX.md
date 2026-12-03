# MantiqatiX — Production Readiness Register

**Review date:** 2026-12-03  
**Primary repository:** `MantiqatiX/mantiqatiX`  
**Production frontend:** GitHub Pages  
**Official Supabase project:** `moyhiluyhjsujhwlyeuu` (`MANTIQATIX FINAL`)  
**Current integration branch:** `integration/demo-supabase-reconciled-20261203`  
**Current integration PR:** [#45](https://github.com/MantiqatiX/mantiqatiX/pull/45)

This register adapts the reusable production controls in `MantiqatiX/New-production-code` to the actual MantiqatiX application. It records evidence and blockers; it is not a production certification.

## Current evidence

| Area | Status | Evidence / remaining work |
|---|---|---|
| React/Vite build | **PASS — integration branch only** | PR workflow built the frontend and checked the public Pages bundle at commit `5f12a09856324ee6fd9dcf30db49dd3ca181278b`. Re-run after every subsequent change. |
| Source safety tests | **PASS — integration branch only** | Source-verification workflow passed at the same commit. New wallet safety checks are being added and require a fresh run. |
| TypeScript | **PASS — integration branch only** | `tsc --noEmit` passed at the same commit. |
| Production hosting | **NOT UPDATED BY THIS PR** | PR checks build the Pages artifact; the production deployment step is skipped for pull-request events. `main` has not been changed by this work. |
| Supabase project health | **OBSERVED HEALTHY** | Connected project `MANTIQATIX FINAL`, ref `moyhiluyhjsujhwlyeuu`, reported `ACTIVE_HEALTHY` during the 2026-12-03 inspection. |
| Customer authentication | **IMPLEMENTED / VERIFY IN STAGING** | Email/password and Google OAuth client flows use Supabase Auth. Session bootstrap grants the customer role only after an exact active customer membership is found. |
| New-account membership | **SERVER-SIDE TRIGGER OBSERVED** | Production Auth user-insert trigger creates a low-privilege `CUSTOMER` membership for tenant `MNTY-PLATFORM`. It does not assign owner or platform-admin roles. |
| Google OAuth provider | **NOT VERIFIED** | The frontend calls Supabase Google OAuth, but provider enablement, client credentials, and allowed redirect URLs must be checked in Supabase Auth settings before claiming end-to-end availability. |
| Password recovery | **IMPLEMENTED / VERIFY IN STAGING** | Supabase reset and password-update flows exist. Verify actual email delivery, allowed redirects, recovery expiry, and revoked sessions. |
| Owner catalog portal | **INTEGRATED / VERIFY END-TO-END** | The main app mounts `PublicOwnerPortal`. Existing-account OTP uses `shouldCreateUser: false`; workspaces are read from the user's RLS-visible memberships and catalog requests are re-authorized by `catalog-admin`. |
| Platform-admin authority | **PARTIALLY WIRED / LEGACY ADMIN UI BLOCKED** | `mnty_can_platform_admin()` exists and is executable by authenticated users. The old client-side admin login remains fail-closed. Do not enable legacy super-admin screens or mutations until every action uses a verified backend contract. |
| Public catalog directory | **BACKEND PRESENT / PUBLIC READ-ONLY** | Public directory data uses the Supabase Edge projection and its canonical GitHub Pages CORS verification. Public-only projections must never enter writable admin state. |
| DEMO order endpoint | **SOURCE ADDED / DEPLOYMENT NOT VERIFIED** | The branch includes a DEMO-only order Edge Function and authorization guards. Do not use it against Production; deploy and verify only against the isolated DEMO project. |
| Production orders | **BLOCKED** | The generic production order-create and order-status contracts are not fully wired and verified. The UI must not claim an order is committed unless the server returns a valid confirmation. |
| Wallet and financial ledger | **BLOCKED** | The legacy wallet state is local preview data. UI transactions are disabled until a server-authoritative ledger, authorization checks, idempotency, and audit trail are implemented and tested. |
| Paymob / payment processing | **NOT VERIFIED / BLOCKED** | Do not collect or claim payment from the legacy frontend. Verify gateway credentials, server-side intention creation, signed webhooks, reconciliation, refunds, and production test evidence first. |
| Advertising spend / wallet deduction | **BLOCKED** | Client-only ad publishing and balance deduction are disabled. A server transaction must authorize the actor, debit the ledger, and create the campaign/ad atomically. |
| Media uploads | **BLOCKED** | Legacy local upload endpoints are not a verified production storage service. Re-enable only through Supabase Storage with scoped authorization, content validation, size limits, and ownership checks. |
| WhatsApp | **MANUAL HANDOFF ONLY** | A user may open a pre-filled WhatsApp link. This does not prove that the platform sent a Cloud API message or received a delivery receipt. |
| Realtime operations | **NOT VERIFIED** | Legacy SSE endpoints are not a verified GitHub Pages production service. Implement and test authenticated Supabase Realtime subscriptions before showing a live-connected status. |
| Backup and restore | **BLOCKED / NOT DRILL-TESTED** | No application-level Supabase backup/restore contract or successful restore drill was verified in this review. Do not display a success claim based on a local snapshot. |
| Monitoring and alerting | **PARTIAL / NOT CERTIFIED** | GitHub Actions provide build/source checks. Production application alerts, actionable logs, operational ownership, and incident response still require evidence. |
| Privacy and legal review | **NOT ASSESSED** | Review data retention, deletion, contact-consent handling, privacy notice, and applicable consumer/sector requirements before launch. |

## Authentication and authorization rules

1. Supabase Auth establishes identity; it does not, by itself, grant business or platform privileges.
2. A newly registered user receives only the low-privilege customer membership created by the server-side Auth trigger.
3. The browser must never create or modify rows in `user_memberships`, set an administrative role in local storage, or trust user metadata as authority.
4. Owner portal workspaces must be derived from the authenticated user's own memberships and rechecked by the `catalog-admin` Edge Function for every read or mutation.
5. Platform-admin authority must be resolved through the independent server-side registry / `mnty_can_platform_admin()` path and rechecked by protected Edge Functions.
6. A user without an eligible membership remains a guest or sees the no-workspace state. Never fall back to the first business in local state.
7. The public catalog is read-only. Public projections cannot be used as a source for private owner writes.

## Reuse from the production foundation

The following practices from `New-production-code` are adopted as project rules:

- Keep production, staging, and DEMO Supabase projects isolated. A DEMO configuration must fail closed rather than fall back to the Production URL or key.
- Keep privileged credentials server-side. Browser code may use only the public/publishable key and user-scoped access tokens.
- Review migrations, RLS, object/tenant/branch boundaries, and denied cases before enabling a mutation.
- Require reproducible checks before merging and preserve a rollback path.
- Record backup/restore, observability, and incident-response evidence instead of treating the existence of a config file as proof.

The generic templates and workflows are references, not replacements for MantiqatiX-specific checks.

## Release gate

Do not merge PR #45 or mark the application production-ready until:

- the current PR head has a green source-verification and Pages build;
- the changed application surfaces have been reviewed, including intentionally disabled legacy operations;
- Google provider settings and redirect allow-list are verified in Supabase Auth;
- the owner catalog portal is tested with a genuine owner, branch-scoped user, read-only member, customer, and unrelated user;
- production order, financial, Paymob, upload, backup/restore, and realtime contracts are implemented and tested before their UI controls are enabled;
- the release commit is merged to `main`, and the actual GitHub Pages deployment is verified against that exact commit.

**Current decision: NOT CERTIFIED FOR FULL PRODUCTION.** The integration branch improves authentication and the public directory boundary, but the remaining blockers above are real release gates.
