# Production-Safe Continuation Checkpoint — 2026-12-03

## Safety boundary

This checkpoint is documentation-only. It does not change application runtime, GitHub Pages configuration, Supabase schema/data/RLS/Auth/grants/secrets, Edge Functions, payments, orders, wallets, or user records. Do not merge or deploy a runtime change solely because its CI is green.

Production site: https://mantiqatix.github.io/mantiqatiX/
Repository: https://github.com/MantiqatiX/mantiqatiX
Observed main commit at review: 65341f1bb25181e109bfde50a4097e7abdeb94d2

## Verified repository state

- The latest observed main commit is the public Pages boot-fallback fix (PR #89 merge commit above).
- PR #89's main-branch workflow run 47169724941 completed successfully, including build, deploy, canonical Pages URL smoke test, and deployed 404 fallback smoke test.
- These checks verify build and HTTP deployment behavior; they do not constitute browser-based visual/runtime acceptance of every user journey.

## Open change review

### PR #88 — private platform-admin registry authorization

URL: https://github.com/MantiqatiX/mantiqatiX/pull/88
Head: c0c17aded7952ae6c1f532252fe5176f00e90d3b
Observed pull-request workflows:
- Source verification run 47158457792: success.
- Pages workflow run 47158457870: success.

The proposed source replaces platform-root inference from generic membership/permission fields with the authenticated private-registry RPC in the catalog-admin Edge Function and owner portal. The PR description states that Production Edge Function catalog-admin remains v34 and no production SQL, RLS, Auth, secrets, data, or Edge Function deployment was changed.

**Disposition: HOLD.** CI success is necessary but not sufficient. Before merge/release, complete exact-head source review and positive/negative authenticated smoke tests for:
1. registered platform administrator receives platform-root access;
2. ordinary business owner is denied platform-root access but can still load only their own RLS-visible workspaces;
3. RPC error, missing value, malformed result, expired/invalid session all fail closed;
4. no tenant/business role can escalate to platform-root privileges.

Do not deploy the Edge Function until those checks and a separately approved production release are complete.

### PR #45 — DEMO Supabase auth/catalog/order primitives

URL: https://github.com/MantiqatiX/mantiqatiX/pull/45

The PR scope explicitly targets isolated DEMO behavior and states it is not a Preview acceptance or Production release. Keep it separate from Production. Review its exact-head CI and DEMO-only project isolation before any merge; do not use DEMO records as production data and do not point Production at DEMO Supabase.

## Ordered continuation plan

1. **P0 — authorization proof:** finish PR #88 source review and positive/negative authenticated smoke-test plan; preserve fail-closed behavior.
2. **P0 — global SECURITY DEFINER review:** independently review the four platform-global callers of `mnty_can_platform_admin()`; design a dedicated migration only after exact function bodies, ownership, search_path, grants, and test coverage are established.
3. **P0 — migration drift:** reconcile repository migrations with the live Production migration ledger read-only. Never reset/replay Production migrations from the current repository snapshot.
4. **P1 — scoped identity:** bind selected membership to server-validated business/branch scopes. UI selection alone is not authorization.
5. **P1 — authoritative data:** replace seed/localStorage-backed business, catalog, and order state with authenticated Supabase reads/writes in isolated, testable increments.
6. **P2 — core journeys:** verify public catalog, owner catalog, customer login, cart/order creation, inventory/availability, and error recovery against the correct environment.
7. **P3 — admin and finance:** connect dashboards, subscriptions, commissions, wallet, accounting, payment and webhook flows only through server-authoritative contracts.
8. **P4 — release acceptance:** browser-based desktop/mobile E2E, accessibility, performance/load, backup/restore, disaster recovery, monitoring, and rollback rehearsal.

## Non-negotiable release gates

- Separate DEMO and Production credentials, data, and projects.
- No client-trusted role labels or UI-only membership authorization.
- No production SQL, RLS, grants, Auth settings, secrets, or Edge Function deployment without an explicit approval and a reviewed rollback plan.
- All runtime changes go through a branch, PR, exact-head CI, review, and controlled release.
- A successful build or HTTP 200 response is not proof of full production readiness.
