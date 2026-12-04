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


---

## Latest revalidation addendum — 2026-12-04

This addendum supersedes the historical candidate statuses above where later exact-head evidence is available. The full commercial release decision remains **BLOCKED**.

### Source recovery — 40/40

A read-only Production inventory was repeated against project `moyhiluyhjsujhwlyeuu`:

- 45 active Production Edge Functions.
- Five tracked Production function directories on `main`.
- 40 active functions without a matching deployable source directory.
- All 40 missing function sources were recovered with their deployed versions, `verify_jwt` flags, bundle hashes, and file lists into Draft PR #185, comprising 55 source/config files.
- Recovered files are under `supabase/recovered-production-functions/`, outside `supabase/functions/`; they are archival only and must not be deployed as-is.
- Live slug reconciliation: 40 expected, 40 recovered, zero missing, zero extra.
- Pattern scan found no obvious embedded secret tokens. This is not a guarantee that no secret exists.
- PR #185 is Draft and unmerged. The 40 functions still require caller discovery, classification, security review, tests, and promotion into deployable source only after approval.

### Confirmed financial Edge Function/RPC mismatches

Read-only Production source and ACL inspection found three integration mismatches:

1. `financial-journal` calls `public.post_financial_journal(jsonb,jsonb)`, but `service_role`, `authenticated`, and `anon` have no EXECUTE.
2. `post-financial-journal` calls `public.post_financial_journal_backend(uuid,jsonb,jsonb)` from a service-role client without the caller Authorization context. The RPC has no EXECUTE grant for `service_role` and requires `p_user_id = auth.uid()`.
3. `settlement-create` calls `public.create_settlement_backend(...)` through a user-scoped client, while the RPC is executable by `service_role` only.

The three route names did not appear in the repository code search performed during this revalidation. Their live caller status is therefore unresolved; do not widen grants as a workaround. PR #185 preserves the exact source and the evidence.

### Paymob callback candidate — PR #146

- Exact PR head: `4bc955bd189f6e7927b987cfe35c290fc719d540`.
- Source Verification run `47221703002`: **SUCCESS**.
- Pages PR build run `47221702795`: **SUCCESS**.
- The deploy job was skipped for the PR; Production `paymob-webhook` remains v11.
- The source workflow completed the Paymob callback disposition tests, JWT configuration check, MantiGO atomic persistence contract tests, Deno type-check, TypeScript validation, and static build.
- Still not verified: disposable PostgreSQL transaction/concurrency/failure-injection tests, Paymob Test Mode end-to-end, independent capture amount inquiry, and refund/void compensating ledger. PR #146 remains Draft/unmerged.

### Browser acceptance candidate — PR #159

- Exact PR head: `31086d00262891f98838070183a658954467a10c`.
- Source Verification run `47224625272`: **SUCCESS**.
- Pages PR build run `47224625234`: **SUCCESS**; the deploy job was skipped.
- Chromium browser suite: **1 passed** on the locally built Pages artifact, using the canonical Pages origin and live read-only Production directory API.
- The test covered desktop and emulated 390px mobile layout, public directory data, search, expansion, pagination, keyboard reachability, horizontal overflow, LCP/CLS/navigation thresholds, and axe WCAG 2.x checks. The test passed its configured critical/serious violation gates.
- A real post-deployment run is wired into the Pages deployment workflow but has not yet run on a merged main deployment. The detailed report and manual screen-reader/device acceptance remain outstanding.
- PR #159 remains Draft/unmerged.

### Updated P6 gate matrix

| P6 gate | Current status | Evidence / missing proof |
|---|---|---|
| Build | PARTIAL PASS | Exact-head PR #159 Pages build and PR #146 static build passed; neither is a full transactional Production release. |
| TypeScript | PARTIAL PASS | Exact-head CI passed on both candidate PRs; does not type-check every recovered function as a deployable tree. |
| Lint | NOT SEPARATE | `npm run lint` is `tsc --noEmit`; no independent ESLint ruleset is invoked. |
| Unit/contract tests | PARTIAL PASS | Selected suites and Paymob contracts pass; recovered source snapshots still need function-specific tests. |
| Integration tests | PARTIAL / BLOCKED | No disposable PostgreSQL replay, payment callback transaction, or complete real-user role-flow acceptance. |
| Browser E2E | PARTIAL PASS | PR #159 local candidate passed; deployed post-deploy browser run has not occurred. |
| Mobile | PARTIAL PASS | Emulated 390px viewport passed; no physical Android/iOS device matrix or signed release. |
| Accessibility | PARTIAL PASS | Axe checks passed configured critical/serious gates; detailed report review, moderate/minor remediation, keyboard walkthrough, and screen-reader acceptance remain. |
| Performance | PARTIAL PASS | Candidate met configured local LCP/CLS/navigation thresholds; no deployed measurement or production-like load test. |
| Backup/Restore | NOT VERIFIED | No current restore-point proof, isolated restore rehearsal, or RPO/RTO evidence. |
| Production deployment | LIMITED | Static/read-only Pages release is verified; transactional app and all 45 active function routes are not certified as a whole. |

### Updated release blockers

1. **P0 — backend authorization and source classification:** classify all 40 recovered functions; review their callers, actor identity, tenant/business/branch scope, CORS, JWT mode, RPC grants, and secret handling. Resolve the three financial RPC mismatches only after proving whether the routes are still used.
2. **P0/P1 — financial integrity:** complete PostgreSQL tests for payment callbacks, idempotency, concurrency, replay, amount/currency binding, and compensating refund/void ledger.
3. **P1 — migration reproducibility:** reconcile all 328 Production migration ledger rows with exact tracked source; no reset/replay or deployment before this is solved.
4. **P1 — Security Advisor:** review warnings by exact object; enable leaked-password protection only through an approved Auth configuration change.
5. **P2 — deployed acceptance:** run PR #159 post-deploy browser acceptance after a future approved Pages deployment; complete physical-device, screen-reader, and manual user-role checks.
6. **P2 — disaster recovery:** verify backup inventory, retention, restore permissions, restore RPO/RTO, and isolated restore rehearsal.
7. **Release acceptance:** complete a Production-equivalent isolated validation path, rollback rehearsal, and explicit release authorization.

### Safety boundary reaffirmed

No Production or DEMO SQL, Auth, RLS, grants, Edge Function versions, secrets, payments, orders, wallets, settlements, or user data were changed during this revalidation. No paid staging branch/project was created. Candidate PRs #146, #159, and #185 remain Draft/unmerged.


## Additional revalidation findings — 2026-12-04 (after source recovery)

### Subscription trial authorization — P1

The active Production `subscription-start-trial` v4 and `start_business_trial_backend` accepted any ACTIVE membership scoped to the requested business, not specifically an owner role. Production currently contains an ACTIVE business-scoped CUSTOMER membership. The SQL also replayed an existing subscription for any matching client-supplied idempotency key without comparing actor/business/tier/sector/duration, and did not prevent a second non-terminal subscription for the same business.

Draft PR #195 adds owner-only authorization in both the Edge Function and SQL proposal, business/idempotency serialization, parameter-bound idempotency, active tier validation, a non-terminal subscription guard, and a preserved legal gate. It is not deployed; static source contracts passed 16/16, while PostgreSQL transaction/concurrency and end-to-end tests remain outstanding.

### ERP purchase receiving — P1 data-integrity blocker

Production `erp-purchase-receive` v4 performs stock balance, receipt, and inventory transaction writes as separate service-role requests. It does not enforce membership branch scope, does not verify that `purchase_order_id` belongs to the same tenant/business or is receivable, and the receipt table has no FK on `purchase_order_id`. The Production schema currently has no purchase-order line-item table, so the route cannot validate received product/quantity against ordered lines. This route is not accepted for commercial ERP release until a transactional RPC and a complete purchase-order line model are implemented and tested.

### Business deactivation — broken integration

Production `business-deactivate` v4 calls `public.deactivate_business(uuid,text)` using a service-role client. The RPC has no EXECUTE grant for `service_role`, `authenticated`, or `anon`, and its body depends on `auth.uid()`; the caller does not forward the user Authorization context. This is a nonfunctional route, not a reason to broaden grants.

### Additional branch/admin hardening signals

- `erp-product-create` treats a NULL membership branch as cross-branch access even for EMPLOYEE/STAFF. No active business-scoped employee/staff memberships were found in the current Production snapshot, but this rule must be narrowed before those roles are assigned to branches.
- `business-register` accepts a SUPER_ADMIN membership metadata shape as platform-root fallback instead of requiring the private registry. The current active root membership also exists in the registry, so this is a hardening requirement, not a confirmed current registry mismatch.
- `mnty-push-dispatch` has `verify_jwt=false` but validates a dedicated shared secret; `health`, `cleanup-catalog-media`, `paymob-webhook`, and `payment-webhook` use custom bearer/secret/signature checks. Do not change their JWT settings without validating the custom authentication path.

These findings are recorded in the source recovery inventory and do not change the release decision: full commercial Production remains **BLOCKED**.


### SMM order creation — P1 schema/contract mismatch

Production `smm-gateway` v14 inserts and queries `smm_orders.idempotency_key`, but the live `public.smm_orders` table has no such column or unique per-user index. The `place_order` path therefore fails during initial order persistence and its duplicate lookup also targets a nonexistent column; it cannot reach wallet debit/provider submission on the current schema.

The live `smm_debit_wallet` RPC locks the wallet row but does not check for an existing debit with the same reference. The wallet transaction table has no unique debit-reference index. Draft PR #198 tracks all seven deployed function source files and proposes the missing idempotency column/index plus an idempotent debit RPC. Static source contracts passed 12/12; no PostgreSQL tests or Production writes occurred.

This is an additional P1 release blocker. Full commercial Production remains **BLOCKED**.


Draft PR #200 now contains a source-only candidate repair for the business-deactivation auth-context mismatch: forward the user's JWT through an anon-key client, derive actor identity with `auth.uid()`, use registry-backed platform-admin authorization, and grant EXECUTE only to authenticated. Static contract assertions passed 12/12; PostgreSQL and role-flow tests remain outstanding. No Production grant or business status was changed.


---

## P6 continuation checkpoint — latest reviewed candidates (2026-12-04)

### Candidate CI status at the time of this checkpoint

| PR | Exact-head evidence | Current disposition |
|---|---|---|
| #185 | Source Verification + Pages build passed on snapshot/manifest commit; later documentation-only commits used `[skip ci]`. | Draft archive; all 45 Production function slugs represented, 42 exact deployed snapshots archived and 3 exact tracked-source matches. |
| #188 | Latest pre-fix Source Verification failed one static test because the SQL `regexp_replace` expression was truncated. Corrected on head `e6a3192bbd0dd516c6c04d4b0f5fc2b93aa535d7`; static source inspection confirms the complete regex/replacement, 12 guard calls, and terminal ROLLBACK. | Post-fix CI intentionally not run to preserve zero-cost constraint. PostgreSQL validation still absent. |
| #189 | Exact-head Source Verification: success; Pages build: success. | Registry-backed platform admin source candidate; Draft. |
| #192 | Exact-head Source Verification and Pages build: success. | Paymob webhook atomicity candidate; SQL proposal still lacks PostgreSQL concurrency/failure-injection and provider sandbox validation. |
| #196 | Earlier exact-head Source Verification failed Deno type-check on an unresolved `updatedLedger` symbol. A newer head `8f13f117572a8370bab1df73b2cf7e74468c0ebb` has a Source Verification run in progress at checkpoint time. | Do not mark passed until that exact run completes. |
| #195 | No exact-head workflow run found at checkpoint time. | Subscription trial owner-only hardening; static checks only. |
| #199 | Exact-head Source Verification and Pages workflow in progress at checkpoint time. | Finance RPC caller-context candidate; wait for exact-head result. |
| #200 | No exact-head workflow run found at checkpoint time. | Business deactivation RPC caller-context candidate; static contract checks only. |
| #202 | Exact-head Source Verification: success; Pages build: success. | MantiGO customer ride-list projection no longer returns the internal metadata/client secret; Draft. |

### New inventory integrity blocker — purchase receiving

Production `erp-purchase-receive` v4 is not safe for transactional inventory use:

- It performs stock balance update/insert, receipt insert, and inventory transaction insert as separate REST operations.
- It does not validate the supplied purchase order, its tenant/business/supplier/status, or the quantity remaining to receive.
- It does not bind the caller's branch membership to the warehouse branch.
- Its read-before-write duplicate check is race-prone; Production's unique stock key `(warehouse_id, product_id)` is not handled with an atomic upsert.
- Production has no `erp_purchase_order_items` table, so ordered product/quantity validation cannot be implemented against an existing line-item contract.

Required solution: establish the purchase-order line-item data contract first, then implement one transaction-backed RPC that locks the order and stock row, validates actor/tenant/business/branch/supplier/status/remaining quantity, applies an idempotency key, and atomically writes receipt, balance, and inventory transaction. Do not invent order quantities or retrofit a line-item schema into Production without a reconciled migration and approved design.

### Release decision

Full Production release remains **BLOCKED**. No PR listed above is merged or deployed as part of this checkpoint. No Production/DEMO database, Auth, RLS, grants, Edge Function, secret, payment, wallet, settlement, inventory, or business record was changed. No paid staging resources were created. Candidate CI status is recorded only for the exact heads/runs stated above; no PostgreSQL integration or Paymob sandbox success is implied.


### CI completion update — 2026-12-04

The previously running exact-head workflows have completed:

- PR #196 head `8f13f117572a8370bab1df73b2cf7e74468c0ebb`: Source Verification **SUCCESS**, 58 successful steps. This includes the MantiGO payment-intent Deno type-check that failed on the prior head; the latest head is green.
- PR #199 head `b3be03c002c011dc223d5db7925dc4dacc7fa95f`: Source Verification **SUCCESS**, 60 successful steps.
- PR #202 head `8b41e94c7bfa21bab443677b8d5bb1bf3818de80`: Source Verification **SUCCESS** and Pages build **SUCCESS**.
- PR #189 head `6fa4366cb2c80b2fdd3d5cce1e86806cc8d3c25c`: Source Verification **SUCCESS** and Pages build **SUCCESS**.
- PR #192 head `fb509751ed7d8a6a89b01c528febc75b5cb89798`: Source Verification **SUCCESS** and Pages build **SUCCESS**.

PR #188's truncated SQL regex was corrected on head `e6a3192bbd0dd516c6c04d4b0f5fc2b93aa535d7` with `[skip ci]`; no post-fix workflow is claimed. PR #195 and #200 have no exact-head workflow runs in the inspected state. These are not treated as CI passes.

### Paymob order-binding completion gap

PR #146 contains useful callback-side checks comparing signed `order.id` with persisted `provider_order_id` for ordinary payment intents, subscriptions and digital-page orders, and with `metadata.paymob_intention_order_id` for MantiGO. However, the deployed ordinary `payment-intent` v10 stores the Paymob Intention ID but not `provider_order_id`; deployed `digital-page-payment-intent` v6 finalizes only the Intention ID and does not persist the returned Paymob order ID. The callback candidate will therefore reject these flows until their intention-creation persistence and the corresponding transaction RPC contracts are updated. The subscription Edge Function stores `provider_order_id`, but its atomic RPC must also validate the same order ID under the transaction lock.

**Payment launch remains blocked** until all four flows persist and transactionally validate the exact provider order ID, and mismatched merchant references are tested against multiple same-amount intents. A webhook-only comparison is not sufficient proof of the full payment boundary.


### Edge Function provenance inventory correction — latest PR #185 head

The latest recovered-source manifest now contains **42 exact deployed snapshots across 61 source/config files**, not 40/55 as stated in the earlier checkpoint. The remaining three of 45 active Production functions are byte-for-byte matches to tracked source: `api` v20, `business-branch-admin` v8, and `public-catalog-directory` v26. Two previously tracked functions, `catalog-admin` v34 and `ai-studio-assist` v1, were also archived because their live deployed versions differed from the tracked source. Combined archive plus exact-source comparison represents all 45 active Production function slugs with zero missing and zero extra. This latest count supersedes the earlier 40/40 snapshot checkpoint. PR #185 remains Draft/unmerged.


### Live Supabase Advisor recheck — Production (2026-12-04)

Read-only `get_issues` returned the following warning-level inventory:

**Security**
- 1 `SECURITY DEFINER` function callable by `anon`: `public.get_mnty_targeted_advertisements(...)`. Its current definition uses an empty search_path and returns only ACTIVE + APPROVED ads within the supplied geo/ad-space filter. This appears to be an intentional public ad-serving endpoint, but its output projection and abuse/rate-limit controls still require product/security sign-off; do not revoke blindly.
- 92 objects/policies reported under `auth_allow_anonymous_sign_ins`. This is a policy-role warning, not proof that 92 tables are readable by anon. The affected policies must be inspected for actual predicates and grants before classifying them as exposure.
- Auth leaked-password protection is disabled. This is a real Auth hardening gap; enablement is a Production Auth configuration change and remains pending explicit release approval and account-impact review.
- 69 authenticated-callable `SECURITY DEFINER` functions. A read-only function-body inventory found 63 with a direct `auth.uid()` reference and 26 with explicit anonymous-session/confirmed-user guards. These numbers overlap and are not a vulnerability count. Several functions delegate to actor-checking helpers; each exposed RPC still needs call-graph review. PR #188 proposes explicit confirmed-user checks for 15 MantiGO RPCs, but its post-fix CI has not been rerun.

**Performance**
- 377 RLS policies trigger `auth_rls_initplan` warnings because `auth.*`/current_setting expressions may be re-evaluated per row.
- 28 tables/actions have multiple permissive policies.
- These are performance/maintainability items, not evidence by themselves of a tenant-isolation bypass. Consolidate and wrap stable auth calls in scalar SELECT subqueries only after preserving exact policy semantics and testing the role matrix.

**Health**
- No warning-level health issues were returned in this check. This is not a substitute for restore rehearsal, backup retention/RPO/RTO proof, or production load tests.

No advisor remediation was applied. All findings remain read-only and are classified for follow-up; no Production settings or policies were changed.


### Migration ledger recheck — latest Production snapshot

The live Supabase migration list still contains **328 applied rows**, from `20260808000000` through `20261203195847`. The deployment repository's current reconciliation PR #1245 still reports **0/89 required source version IDs** matching the Production ledger by exact version identity, while recovering 11 later SQL statements exactly. This is an identity/provenance gap; it does not prove every migration effect is absent, and it does not authorize replaying or renaming historical migrations. Full migration-source reconstruction and forward-replay validation remain P1 release blockers. No migration was applied.


## Historical migration provenance recovery — 2026-12-04

The separate deployment repository `MantiQatiX/Manty`, Draft/open PR #1245, now contains 18 exact Phase 30 legal migration files recovered from Production's `supabase_migrations.schema_migrations.statements[1]`. Each recovered file was re-read from GitHub and compared character-for-character with the live stored statement: 18/18 exact. The migration-chain and Production verification source now check the recovered historical files. No migration was replayed.

This does not clear the post-RC424 migration gate. Its JSON manifest lists 96 required version IDs while the static contract and migration-chain validator list 89; seven IDs remain outside those static lists. Two of the seven are present in the live ledger and five are absent from the live ledger and have no source files on the branch. The 96-version ledger check still reports 94 absent IDs. This count/provenance mismatch remains BLOCKED pending explicit reconciliation.
