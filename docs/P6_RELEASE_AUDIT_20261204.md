# P6 Release Gate Evidence — 2026-12-04

## Decision

**Full commercial production release: BLOCKED.**

The public GitHub Pages directory has a separately verified static/read-only release path. That does not prove the merchant, administrator, order, inventory, accounting, wallet, subscription, or payment runtime is production-ready.

This is an evidence snapshot. A checklist item is not considered complete because a source file or an earlier report claims it is complete.

## Source and environment

| Item | Current evidence |
|---|---|
| GitHub source of truth | `MantiqatiX/mantiqatiX`, branch `main` |
| Main commit at snapshot | `74e59bd702037ee04b21158af2186c73940dd2a9` |
| Production Supabase project | `MANTIQATIX FINAL`, ref `moyhiluyhjsujhwlyeuu`, `ACTIVE_HEALTHY` |
| DEMO Supabase project | Separate ref `lkijdgqanbqjudiducjt`; do not merge its data/configuration into Production |
| Production migration ledger | 328 recorded migrations |
| Active Production Edge Functions | 45 |
| Tracked directories under `supabase/functions` on main | 6, of which 5 match active Production function slugs and 1 is the isolated DEMO function |
| Production database mutations in this audit | None |
| Production Edge Function deployments in this audit | None |

The live migration ledger must not be reset or replayed from the repository's small local migration directory. PR #118 keeps proposed production SQL under `supabase/proposals/` pending migration-history reconciliation and isolated testing.

## Deployment and CI evidence

### Public Pages deployment

The latest verified Pages deployment inspected during this audit was run `47217180397`, against main commit `10c78a26383e167a66943da96ff3f9e920b8b465`. A follow-up main commit `74e59bd702037ee04b21158af2186c73940dd2a9` corrected SQL proposal terminators and regression tests; it is source-only and does not alter Production. Its build and deploy jobs completed successfully, including:

- Dependency installation.
- Source-safety and public-directory privacy checks.
- Membership, profile, employee-RPC normalization tests.
- AI Studio workspace-boundary checks.
- TypeScript validation (`npm run lint`, implemented as `tsc --noEmit`).
- Vite static build and demo-fixture exclusion.
- Canonical Pages URL and deployed 404 fallback smoke tests.

That main commit is also the commit currently recorded as latest on `main`. The Pages build job and deploy job both completed successfully for run `47217180397`.

### Paymob callback hardening

PR #128 adds a tracked copy of the currently deployed `paymob-webhook` v11 source and proposed guards:

- Extract HMAC from Paymob's callback URL query parameter first; retain a body fallback only for compatibility.
- Preserve HMAC-SHA512 verification and constant-time comparison.
- Keep pending and authorization-only callbacks out of settlement.
- Prevent refund and void callbacks from entering success/settlement branches until a compensating-ledger workflow exists.
- Add 12 Node tests and a Deno type-check step.

Local helper verification: 12/12 tests passed. The first GitHub Actions run passed on an earlier commit; a newer exact-head run was queued after the last source update. PR #128 remains a draft and has not been merged or deployed. The live Supabase Edge Function remains v11.

Paymob reference documentation:
- [Transaction callbacks](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/transaction-callbacks)
- [HMAC](https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/hmac)

Paymob documents transaction callbacks after payment and after later payment actions, and specifies the HMAC in callback query parameters. A refund/void event must not be treated as a new successful payment. The current PR blocks those events but does not implement ledger reversal; that remains a deliberate release blocker.

### Browser acceptance candidate

PR #133 adds a Playwright 1.65.2 Chromium suite and axe-core 4.14.1 scan for the deployed public directory. It exercises desktop and 390px mobile layouts, checks the live read-only directory API and approved activity cards, searches and expands an activity, checks keyboard reachability and horizontal overflow, records DOMContentLoaded/load/LCP/CLS, and fails on critical axe-core violations. The suite is wired to run against the canonical deployed Pages URL in source-verification and again after a future successful main deployment. PR #133 is draft-only; do not claim these new browser checks have passed until its GitHub Actions run completes and its axe report has been reviewed. The scan reports serious violations but currently fails only on critical impact, so serious results still require manual remediation/acceptance.

## Supabase source parity

Live read-only inspection returned 45 ACTIVE Edge Functions. Only five live function slugs have matching source directories on `main`:

- `ai-studio-assist`
- `api`
- `business-branch-admin`
- `catalog-admin`
- `public-catalog-directory`

The remaining 40 active deployed slugs have no matching directory on `main`:

```text
ai-gemini-proxy
approval-list
business-approval
business-deactivate
business-onboarding-status
business-register
catalog-platform-admin
cleanup-catalog-media
digital-page-order-create
digital-page-payment-intent
directory-listings
erp-product-create
erp-purchase-receive
facebook-page-import
financial-journal
health
legal-center
legal-cms
legal-consent
legal-gate
mantigo-payment-intent
marketing-lead-create
mnty-customer-registration
mnty-provider-onboarding-review
mnty-provider-onboarding-submit
mnty-push-dispatch
mnty-registration-review
order-create
order-status-update
owner-orders
payment-intent
payment-webhook
paymob-webhook
post-financial-journal
public-catalog
settlement-create
settlement-financial-atomic
smm-gateway
subscription-payment-intent
subscription-start-trial
```

This is a source/provenance gap, not proof that every one of these functions is vulnerable. Each must be classified as one of:
1. Required active function — recover and track exact deployed source, then add tests.
2. Superseded route — prove all callers migrated, then schedule a reviewed retirement.
3. Intentionally public function — document data projection, input validation, rate limiting, and grants.
4. Unused/obsolete function — establish zero callers and a rollback plan before deactivation.

Do not bulk-delete or disable these functions. In particular, `verify_jwt=false` is not by itself proof of public access: inspect each function's own Bearer-token validation and authorization logic.

## Supabase security and database review signals

Current read-only Supabase issue scan returned **zero Critical issues** and six warning categories:

| Warning category | Affected count |
|---|---:|
| SECURITY DEFINER executable by anon | 1 |
| Anonymous-access policy warnings | 92 |
| Leaked-password protection disabled | 1 |
| Auth/RLS initplan performance warnings | 377 |
| SECURITY DEFINER executable by authenticated | 69 |
| Multiple permissive policies | 28 |

These counts are review signals, not a finding that every object is insecure. Review each function's body, `auth.uid()` check, pinned `search_path`, argument scope and exact EXECUTE grants. Review policies individually; do not bulk-open or bulk-revoke them.

PR #118 keeps proposed MantiGO authorization/search-path SQL outside production migrations until the remote migration ledger is reconciled and positive/negative tests pass.

## P6 gate matrix

| P6 gate | Status | Evidence / missing proof |
|---|---|---|
| Build | PARTIAL PASS | Main Pages workflow passed for the earlier verified SHA; newer main run was still running at snapshot. PR #128 exact-head run pending. |
| TypeScript | PARTIAL PASS | `tsc --noEmit` passed in the earlier Pages workflow; not a full test of every Edge Function. |
| Lint | NOT SEPARATE | The current `lint` script is `tsc --noEmit`; no independent ESLint rule set is invoked by that script. |
| Unit tests | PARTIAL PASS | Selected unit/contract tests run in CI; PR #128 adds 12 Paymob-specific cases. |
| Integration tests | PARTIAL | Supabase contract/source checks exist; full real-user operational integration has not been accepted end to end. |
| Browser E2E | NOT VERIFIED | No Playwright/Cypress browser E2E suite is currently tracked. HTTP smoke checks are not browser E2E. |
| Mobile | NOT VERIFIED | No signed Android release/device matrix or real-device regression evidence in this release snapshot. |
| Accessibility | NOT VERIFIED | No automated axe/WCAG report or manual keyboard/screen-reader acceptance evidence. |
| Performance | NOT VERIFIED | No reproducible browser performance report or production-like load test against the current full runtime. |
| Backup/Restore | NOT VERIFIED | No current backup inventory, restore-point proof, or isolated restore rehearsal was available through the connected read-only inspection. |
| Production deployment | LIMITED | Static/read-only GitHub Pages deployment is verified; the full transactional application and operational Edge Function set are not accepted as a complete production release. |

## Remaining release blockers, ordered

1. **P0 — source parity:** account for all 40 active Edge Functions with no matching source directory in main.
2. **P0 — backend authorization:** complete and verify resource-level tenant/business/branch scopes, including direct RPC/PostgREST access.
3. **P0/P1 — financial callbacks:** merge only after exact-head CI; add staging proof for query HMAC, failed/pending/auth/captured/refund/void callbacks; implement atomic compensating ledger processing before acknowledging completed refund/void events.
4. **P1 — migration reproducibility:** reconcile 328 remote history rows with tracked migrations; build a clean isolated staging reconstruction before any production migration operation.
5. **P1 — Security Advisor:** review all warnings by exact object and turn on leaked-password protection through the approved Auth configuration path.
6. **P2 — E2E/mobile/accessibility/performance:** establish reproducible test suites and acceptance thresholds for the actual deployed user journeys.
7. **P2 — disaster recovery:** verify backups, retention, restore permissions, restore RPO/RTO, and complete an isolated restore rehearsal.
8. **Release acceptance:** stage a complete candidate, run smoke tests with owner/customer/staff roles, verify rollback, and obtain release authorization.

## Safety boundary

This audit and PR #128 did not change Production SQL, RLS, grants, Auth settings, secrets, Edge Function versions, payments, orders, wallets, subscriptions, or user records. No live payment test was initiated. Keep the full commercial launch blocked until all mandatory P6 and upstream security/data-integrity gates have direct evidence.
