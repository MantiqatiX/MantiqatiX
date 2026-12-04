## Latest verified production checkpoint — 2026-12-04

- **P2 PUBLIC DIRECTORY — LIVE:** latest Pages run `47216241521` passed. Public directory preflight/GET returned HTTP 200 and exposed 10 businesses, 47 products/services and 12 prices. Public contact consent is 0/10, so direct contact details and branch coordinates remain hidden.
- **P0 MANTIGO AUTHORIZATION — SOURCE ONLY:** PR #129 merged the registry-only guard and SECURITY DEFINER search_path proposals with exact-head source verification. No Production SQL was applied; runtime authorization remains blocked pending migration reconciliation and isolated staging tests.
- **P0 MANTIGO CONFIRMED-USER RPC GUARDS — SOURCE CHECKS PASS / PROPOSAL ONLY:** PR #188 adds a confirmed-user guard to 15 authenticated MantiGO RPCs and corrects the captain-earnings rewrite. The duplicated SQL proposal tail was removed, the explicit earnings function now uses an empty search_path, and exact-head build + Source Verification passed; deployment was skipped. Still requires isolated PostgreSQL positive/negative role tests and caller/scheduler reconciliation before any Production migration.
- **P0 PAYMOB ORDER BINDING — BLOCKER:** Production `paymob-webhook` v11 verifies HMAC over `order.id` but uses unsigned `order.merchant_order_id` as its primary payment lookup without binding the two. Ordinary `payment-intent` v10 and digital-page v6 do not persist the provider order ID; subscription v5 stores it but does not compare it on successful merchant-reference lookup; MantiGO v6 stores it in metadata but the webhook ignores it. PR #185 now archives the exact deployed sources and includes `docs/security/PAYMOB_ORDER_BINDING_P0_REVIEW_20261204.md`. Production payment tables and Paymob events were empty in the inspected snapshot; no exploit test was performed.
- **P0 MANTIGO PAYMENT / SETTLEMENT — IN PROGRESS:** PR #192 proposes an atomic event/ledger RPC and passed exact-head source verification, but review found missing signed order binding, commission snapshot/READY settlement transition, provider/method checks, and conflicting-final-state handling. PR #158 reserves a single payment-intent attempt, but must require a non-empty `paymob_intention_order_id` before reuse or returning the client secret. PR #128 is closed/unmerged; do not reuse its SQL unchanged because it compares the Paymob order ID against `provider_intent_id` (the intention ID), not `metadata.paymob_intention_order_id`.
- **P0 PAYMENT SOURCE RECOVERY — SOURCE COVERAGE COMPLETE ON PR #185 BRANCH (NOT MERGED):** PR #185 archives 42 exact Production Edge Function snapshots (61 files) under the non-deployable `supabase/recovered-production-functions/` tree. The remaining 3 active functions (`api` v20, `business-branch-admin` v8, `public-catalog-directory` v26) are exact matches to tracked source, giving source coverage for all 45 active slugs. The archive is excluded from app tsc while its integrity script remains enabled. Source Verification and Pages Build passed on snapshot/manifest commit `12f02c30b5795d6ef9445a10fe21bb94399c4fe3`; later commits are documentation-only.
- **P0 SMM BOOTSTRAP LATCH — PROPOSAL ONLY:** PR #205 adds a permanent private consumed latch independent of `auth.users` cascade, initialized consumed for current Production, with empty search_path and rollback-scoped SQL. Exact-head Source Verification and build passed; deploy was skipped. No Production Auth/schema/trigger changes were made. The original bootstrap migration source must still be reconciled and the last-admin-delete/next-signup scenario must pass in an isolated database.
- **P0 AI STUDIO AUTHORIZATION DRIFT:** active Production `ai-studio-assist` v1 still authorizes by active SUPER_ADMIN membership + global scope + full_control, while tracked candidate source uses the private registry RPC. Current eligible account is registered, so no current non-registry account was identified; the live contract is still weaker and must be replaced after negative role-matrix tests. `catalog-admin` v34 is also archived because its source differs from tracked candidate, but both inspected versions use registry-backed root proof.
- **P1 SUBSCRIPTION TRIAL AUTHORIZATION — PR #195:** the Edge Function now requires OWNER/BUSINESS_OWNER membership for the exact business, but the service-role RPC still accepts any ACTIVE membership, performs a global idempotency-key lookup without business/actor scoping, and has no serialized one-active-subscription-per-business+sector invariant. Production `business_subscriptions` was empty at the read-only snapshot. Fix the RPC and add cross-business key-reuse/concurrency tests before enabling trials.
- **P1 PAYMENT INTENT BRANCH SCOPE — PR #193:** the branch adds business/branch-aware authorization to `create_payment_intent_backend`; its Edge Function source is byte-for-byte the deployed v10 baseline. It still does not persist Paymob `intention_order_id` and the RPC accepts any non-empty provider/payment method; require the order ID and a provider/method allowlist as part of the P0 Paymob fix.
- **P1 SMM GATEWAY — PR #198:** the module remains hard-disabled by `SMM_INITIAL_LAUNCH_DEFERRED=true`. Before enabling, remove membership-based SUPER_ADMIN fallback from `isAdmin`, keep the wallet debit/order transition atomic and fail-closed, replace the proposal's easy-to-commit `COMMIT` ending with a rollback-scoped verification artifact, and pass duplicate/concurrency/provider-timeout tests.
- **SUPABASE PRODUCTION:** ACTIVE_HEALTHY, Postgres 17.6, 328 migration-ledger entries. The repository's four tracked SQL migration files are not a complete source history. No staging branch exists; a Supabase branch is estimated at $0.01344/hour and was not created pending approval.
- **AUTH SECURITY:** leaked-password protection is disabled and the organization plan is Free; Supabase documents this feature as Pro+ only. It is not marked fixed.
- **P1 FULL APP GAP:** Pages builds `src/public-pages.tsx` (public directory + owner catalog portal), not the full `src/App.tsx` application. The current AppContext contains 66 fetch call sites and 22/23 localStorage reads/writes; `server.ts` has 136 Express routes, while Production Edge API has 9 explicit route patterns. Vercel has no project linked to `MantiqatiX/mantiqatiX`.
- **EMPLOYEE UI:** `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false`; remain disabled pending owner/confirmed-employee E2E.
- Detailed current evidence and release gates: [Production Readiness Audit 2026-12-04](docs/PRODUCTION_READINESS_AUDIT_20261204.md). Current-main legacy API inventory: [Frontend API Migration Matrix 2026-12-04](docs/FRONTEND_API_MIGRATION_MATRIX_20261204.md).

---

## Latest verified P3 checkpoint — 2026-12-03 22:12 UTC

- `MERGED + DEPLOYED — PR #127`: Supabase-authenticated identities can now open the existing account-profile modal even while `authSession.role` intentionally remains `guest`. Navbar login action is shown only when there is no Supabase identity. This is presentation-only; it does not infer or assign a customer, owner, employee, or admin role. Merge commit: `2a769cf5fb9ff3fdfc39386f8f705cf1fc06da5f`.
- `PASS — PR #127 CI + DEPLOY`: source verification, TypeScript, Supabase profile tests, membership tests, business employee normalizer tests, production frontend build and GitHub Pages deploy/smoke checks passed. Runs: `47214186160`, `47214186039`, `47214445946`, `47214444261`.
- `CUSTOMER SIGNUP CONTRACT — LIVE READ-ONLY VERIFIED`: Production `auth.users` insert trigger invokes a private SECURITY DEFINER helper with empty `search_path`. It creates only an active `CUSTOMER` membership in `MNTY-PLATFORM`, with empty permissions and no business or branch scope. Anonymous Auth users are excluded; helper EXECUTE is not granted to anon/authenticated callers.
- `PROFILE STORAGE — LIVE READ-ONLY VERIFIED`: Production has `user_profile_media` and `user_consents`, but no general-purpose `profiles`, `user_profiles`, or `account_profiles` table. Current profile display name/contact phone are stored in the authenticated user's editable Auth `user_metadata`; phone is unverified and email change is not implemented. A durable profile schema remains an open P3 item.
- `EMPLOYEE UI`: PR #125 is merged and deployed but the Pages workflow explicitly hard-sets `VITE_EMPLOYEE_MANAGEMENT_ENABLED=false`. The owner HR panel remains unavailable until a confirmed-employee browser E2E release gate passes.
- `P0 SMM`: PR #126 documents the conditional first-admin bootstrap/cascade lifecycle risk and a permanent one-time latch remediation candidate. No Production/DEMO database changes were made.
- P3 is NOT complete: durable user profile storage, verified phone/email-change flows, owner-to-confirmed-employee activation/browser E2E, membership-to-business/branch server authorization across all operations, and cross-role isolation/revocation tests remain open.

---

## P0 security checkpoint — SMM first-admin bootstrap lifecycle — 2026-12-03

- `CONDITIONAL PRIVILEGE-BOOTSTRAP RISK`: Production `auth.users` has an AFTER INSERT trigger `trg_smm_bootstrap_admin` calling `public.smm_bootstrap_first_admin()`. The function inserts the new Auth user into `public.smm_admins` whenever that table is empty.
- `CURRENT STATE`: `smm_admins` currently has one row; RLS is enabled with a restrictive deny policy for `anon`/`authenticated`; direct DELETE is false for `anon`, `authenticated`, and `service_role`. The FK `smm_admins.user_id -> auth.users.id` is `ON DELETE CASCADE`. Therefore ordinary new signups are not admins today, but deleting the last SMM admin Auth user can empty the registry and re-open first-signup auto-promotion.
- `EXISTING HARDENING`: migration `20260927033925_harden_smm_bootstrap_trigger_execute_privilege` revoked direct EXECUTE from `PUBLIC, anon, authenticated`; this does not stop the trigger firing. Migration `20260927074210_harden_smm_table_api_privileges` hardens SMM provider-table privileges. The original bootstrap/table-creation source is not present in the current repo or in the inspected migration statements.
- `NO PRODUCTION MUTATION`: this audit was read-only. No Auth account, SMM admin row, schema, RLS, grant, trigger, function, or secret was changed.
- `NEXT P0`: implement a permanent private bootstrap-consumed latch, initialized as consumed for the current Production state; test last-admin deletion and next-signup denial in an isolated environment. Do not test this by deleting real Production accounts.
- Detailed evidence and candidate remediation: [docs/PRODUCTION_SMM_BOOTSTRAP_CASCADE_AUDIT_20261203.md](docs/PRODUCTION_SMM_BOOTSTRAP_CASCADE_AUDIT_20261203.md).

---

## Latest verified checkpoint — P3 identity, employee authorization and source reconciliation — 2026-12-03

- `MERGED + DEPLOYED — PR #122`: Supabase-authenticated users now use a dedicated account-profile panel instead of the legacy DEMO customer/subscriber profile state. Display name and contact phone are saved to the signed-in Auth user's `user_metadata` only after `auth.getUser()` confirms the same user ID. Email remains read-only pending a separate email-confirmation flow; phone is explicitly unverified. This metadata is display-only and is never used for authorization. Merge commit: `61d27a88834811f6fa078f0d1c740d927d64b30c`.
- `PASS — PR #122 CI + LIVE PAGES DEPLOY`: profile normalizer tests, membership tests, source-safety, TypeScript, frontend build and public-bundle checks passed. Post-merge GitHub Pages build and deployment runs `47208849887` and `47208851620` completed successfully. Site: https://mantiqatix.github.io/mantiqatiX/.
- `LIVE MIGRATION LEDGER UPDATE`: read-only Supabase migration-list query currently reports 328 Production entries and 17 DEMO entries. The older count of 326 in previous snapshots is superseded by this live observation. This is only a ledger count; it does not prove that the repository contains all historical migration source files.
- `EMPLOYEE TABLE SAFETY`: Production and DEMO both contain `business_employees` and `business_job_positions`; RLS is enabled on both tables and neither has direct row policies or authenticated table grants. Employee operations must use the server-validated RPC path, not direct browser table writes.
- `EMPLOYEE RPC PARITY`: the live definitions and argument signatures for `mnty_business_employee_list_scoped`, `mnty_business_employee_position_upsert`, `mnty_business_employee_upsert`, `mnty_business_employee_permission_ceiling_allows`, and `mnty_business_employee_permissions_subset` have matching MD5 fingerprints in Production and DEMO. The inspected user-facing RPCs reject anon; list/upsert RPCs allow authenticated calls but validate the actor and scope server-side.
- `DEMO AUTHZ TESTS — READ ONLY`: an active owner successfully read the employee/position JSON shape for its own business/branch. An unassigned authenticated actor was denied with `BUSINESS_HR_FORBIDDEN`. Existing Manager and Staff test actors were also denied employee-list management access with `BUSINESS_HR_FORBIDDEN`; do not expose HR administration to these roles unless a specific server permission is granted and independently tested. Permission-ceiling tests passed in both databases: a permitted subset returned true, an escalation returned false, and a platform-scope payload returned false.
- `NO DATA MUTATION`: no employee rows were added; DEMO employee-row count was zero. No Production or DEMO schema, migration, RLS, grant, role, membership, Auth settings, secrets, Edge Functions, orders, payments or wallet records were changed in this checkpoint.
- `SOURCE RECONCILIATION BLOCKER`: the current Git repository tracks four SQL migrations under `supabase/migrations`; none of those current files contains the live employee-table/RPC definitions. The live Production migration ledger is much larger. The exact originating migration/source for the employee RPCs has not yet been traced, so do not wire employee CRUD UI or create a replacement migration until the historical source is identified and the live definitions are reconciled.
- `P3 STATUS`: Google OAuth and Email OTP flows already exist; P3.1 account-profile work is merged and deployed; membership discovery remains separate from authorization. Employee/manager access boundaries are fail-closed in DEMO. PR #125 adds a scoped owner HR UI candidate with green CI, but the feature is deliberately disabled by default (`VITE_EMPLOYEE_MANAGEMENT_ENABLED=false`) until the owner/confirmed-employee E2E release gates pass. See [P3 employee release gate](docs/P3_EMPLOYEE_MANAGEMENT_RELEASE_GATE_20261203.md). P3 is NOT complete: durable profile storage, phone verification, workspace authorization, invitation/acceptance lifecycle, role-isolation E2E, and complete source-tracked employee migrations remain open.
- Detailed evidence and next gates: [docs/P3_OWNER_EMPLOYEE_AUTHZ_AUDIT_20261203.md](docs/P3_OWNER_EMPLOYEE_AUTHZ_AUDIT_20261203.md). Live employee source capture: [employee module snapshot](docs/reference/live-production-employee-module/employee_module_reference_snapshot_20261203.md) (reference only, not a migration).

---

## Current verified execution snapshot — 2026-12-03

- `main` is the production source branch. PRs #75 (private-registry boolean RPC migration), #76 (business/branch-scoped order creation), #77 (production audit/reference material), #84 (AI Studio workspace shell and verified-only platform-root status), and #86 (active membership workspace selector) are merged.
- Frontend deployment run `47155775446` completed successfully after PR #86. Build, TypeScript, source-safety, Supabase membership normalization/workspace-selection tests, AI Studio boundary, public-directory privacy, bundle fixture-exclusion, canonical URL HTTP 200, and deployed 404 smoke checks passed. Site: https://mantiqatix.github.io/mantiqatiX/.
- Production Supabase project ref is `moyhiluyhjsujhwlyeuu` (MANTIQATIX FINAL), status ACTIVE_HEALTHY. Production migration history contains 326 entries.
- `mnty_active_membership(NULL,NULL,NULL)` is verified to return the authenticated user's active memberships; `anon` cannot execute it and `authenticated` can. PR #86 now lists and selects a membership in the UI. The selected membership is only session/UI context: it does not grant a role, permission, or server-side access, and is not persisted across reloads.
- Supabase Auth records a separate `supabasePlatformAdminVerified` flag only when the deployed `mnty_platform_admin_list_custom_roles()` RPC returns a successful JSON array. The application role remains `guest`; the full admin dashboard remains closed because its operations and data are not yet Supabase-authoritative.
- The AI Studio workspace source is in `main`, but `VITE_AI_STUDIO_ENABLED=false`; the production Gemini workspace is not active. Drafts remain browser-local, preview is standalone HTML only, and no GitHub commit/deploy automation exists.
- Live Edge Functions remain `api` v19 (`verify_jwt=false`, with Bearer validation in source) and `ai-studio-assist` v1 (`verify_jwt=true`). No Production Edge Function was replaced.
- The repository tracks `20261203153000_platform_admin_registry_boolean_guard`, but it is NOT present in live migration history; `mnty_is_registered_platform_admin()` is absent in Production. The separate API candidate that calls this RPC must not be deployed before the migration is reviewed and applied.
- A separate P0 authorization gap remains: `mnty_can_platform_admin()` still delegates to the generic permission engine and is referenced by four platform-global SECURITY DEFINER operations. The new boolean RPC does not fix those callers; they require a dedicated reviewed migration and positive/negative tests.
- Security Advisor reports 68 authenticated-executable SECURITY DEFINER functions, one anon-executable SECURITY DEFINER ad-delivery function, and disabled leaked-password protection. A read-only policy check found no anon/PUBLIC INSERT, UPDATE, DELETE, or permissive ALL policies in the public schema. The anonymous-policy warnings include public-read and explicit-deny policies; zero critical Security Advisor issues were returned.
- `New-production-code` remains independent reusable reference material only. No SaaS starter migrations or runtime were imported into MantiqatiX Production. No Supabase SQL, Auth/RLS/GRANT setting, secret, payment, wallet, order, or user record was changed in this session.

### Next execution order

1. **P0:** harden `mnty_can_platform_admin()` and its four platform-global SECURITY DEFINER callers using a new, reviewed migration; test tenant-admin denial and registered-platform-admin success.
2. **P0 / approval-gated:** review and apply `20261203153000_platform_admin_registry_boolean_guard` to Production; verify function ownership, `search_path`, grants, anon denial, authenticated positive/negative behavior, and migration ledger reconciliation.
3. **P0 / approval-gated:** deploy the resource-scoped API candidate only after its migration dependencies are live; verify cross-tenant/business/branch positive and negative cases with authenticated accounts.
4. **P0 / approval-gated:** deploy the strict-registry `ai-studio-assist` candidate while preserving `verify_jwt=true`; run authenticated Gemini smoke tests before enabling the frontend flag.
5. **P1:** bind the selected membership to server-validated business/branch API scopes for every operation; selection remains UI context until then.
6. **P1/P2:** replace seed/localStorage-backed production business/order/catalog state with Supabase-authoritative reads and writes. Keep localStorage only for UI preferences and bounded drafts.
7. **P4/P5:** connect Super Admin operations, subscriptions, orders, inventory, accounting, commissions, wallets, Paymob, settlements, and webhooks to verified backend contracts.
8. **P6:** complete desktop/mobile E2E, accessibility, performance, backup/restore, disaster-recovery, branch-protection, and final release acceptance.

---
## Production API authorization checkpoint — 2026-12-03

- `PASS — PR #73 MERGED`: documented the read-only review of deployed Production API v19 and its tenant/business/branch authorization gaps.
- `PASS — PR #74 MERGED`: preserved the exact v19 baseline and added scoped authorization helpers/tests for catalog, order reads, payment-intent access, and cash confirmation. This did not deploy the candidate.
- `IN PROGRESS — PR #76 OPEN`: closes the remaining `POST /api/v1/orders` route gap by requiring either an active CUSTOMER membership for public checkout or an active operational membership scoped to the requested business and branch; independently checks that the selected branch is active and belongs to that business/tenant.
- `RPC REVIEW — READ ONLY`: `create_order_backend` is executable by authenticated users but binds `p_customer_id` to `auth.uid()`, requires a published/operational business and active matching branch/provider, and recalculates item availability and current prices server-side. `confirm_cash_payment` is not executable by anon/authenticated and is service_role-only; its edge route still requires the scoped authorization guard.
- `PLATFORM ADMIN`: `mnty_can_platform_admin()` is broader than the private registry. The candidate uses `mnty_platform_admin_list_custom_roles()`, whose body checks `private.platform_admins`; do not infer platform-root access from tenant roles.
- `PRODUCTION BOUNDARY`: active Supabase `api` remains version 19 (`verify_jwt=false`, with Bearer validation in source). No production SQL, grants, RLS, Auth settings, Edge Function, order, payment, wallet, or business data has been changed by PR #76.
- `NEXT GATES`: wait for PR #76 Source Verification and Build checks; inspect results; then continue direct-RPC and route-level authorization coverage. Do not deploy the Edge Function until CI, source/RPC review, and explicit production release approval are complete.

---

# MANTIQATIX ENTERPRISE PLATFORM — MASTER PRODUCTION TODO LEDGER

## Production audit override — 2026-12-03

The historical `[VERIFIED]` entries below are not, by themselves, evidence that the current GitHub Pages deployment or Supabase runtime is production-complete. The latest read-only audit is recorded in [`docs/PRODUCTION_READINESS_AUDIT_20261203.md`](docs/PRODUCTION_READINESS_AUDIT_20261203.md). Where that audit conflicts with older descriptions, the current audit takes precedence.

- The local JSON/seed-data Express runtime is explicitly blocked in production by `R7_LOCAL_JSON_RUNTIME_NOT_APPROVED` in `server.ts`.
- GitHub Pages serves a static frontend; legacy `/api/*` routes are not available there. Some `AppContext` business data remains seed/localStorage-backed and is not yet Supabase-authoritative.
- Supabase Auth OTP/Google verifies identity, but the frontend does not yet activate a scoped customer/merchant/platform-admin workspace from the returned memberships. Do not trust client role labels.
- Production currently records 326 Supabase migrations while the repository tracks only two migration files. Do not reset or replay production from this repository state.
- Production Edge Function `api` remains at v19. PR #76 is a source candidate only; it passed 31 authorization tests, source verification, and build checks after the Deno type fix, but it has not been merged or deployed.
- New-production-code reference material is preserved under `docs/reference/new-production-code/`; its Next.js application files and SaaS-specific migrations are not compatible drop-ins and are not active MantiqatiX code.

---

**وثيقة التنفيذ والتحقق والمطابقة الإنتاجية الشاملة حتى الإطلاق التجاري الفعلي**

- **الإصدار المعماري:** Production v19 Flexible Commission (`production-v19-flexible-commission`)
- **تاريخ الاعتماد والتحديث:** 2026-11-10
- **حالات المهام المعتمدة:**
  - `[VERIFIED]` : تم التنفيذ واجتاز الاختبارات البرمجية والتحقق المباشر
  - `[IMPLEMENTED]` : تم التنفيذ البرمجي وجارٍ التحقق الموسع
  - `[IN PROGRESS]` : قيد التنفيذ النشط حالياً
  - `[TODO]` : مجدول للتنفيذ وفق مسار التبعيات
  - `[WAIT]` : بانتظار مدخلات أو اكتمال مرحلة سابقة
  - `[BLOCKED]` : معطل بانتظار عائق خارجي (إن وجد)

---

## فهرس المراحل الإلزامية الـ 12

1. **المرحلة 1: اعتماد البنية الحالية وقفل التصميم والواجهات (Current UI/UX Lock & 1360px Canvas)**
2. **المرحلة 2: محرك الـ Backend وقاعدة البيانات والربط مع Supabase (Production Engine & Database)**
3. **المرحلة 3: نظام الهوية والمصادقة والصلاحيات (Authentication, Identity & RBAC/RLS)**
4. **المرحلة 4: الكتالوج والتصنيفات والبحث والتصفية الجغرافية (Catalog, 15 Sectors & Geo Filtering)**
5. **المرحلة 5: سلة الطلبات ودورة حياة الطلب (Orders, Cart & WhatsApp Dispatch)**
6. **المرحلة 6: النظام المالي والعمولات والاشتراكات والمحافظ (Finance, Zero-Default Commission & Wallets)**
7. **المرحلة 7: لوحات التحكم والإدارة والتشغيل (Merchant & Super Admin Dashboards)**
8. **المرحلة 8: التسويق الرقمي وإدارة العملاء CRM والإعلانات (Marketing, CRM Leads & Ads Engine)**
9. **المرحلة 9: الإشعارات والأتمتة والتكاملات الخارجية (Paymob, WhatsApp, Gemini AI, Gmail)**
10. **المرحلة 10: تطبيق الموبايل وحزمة Android (Android WebView Wrapper & Assets)**
11. **المرحلة 11: الأمان والامتثال والنسخ الاحتياطي وحماية البيانات (Security, Audit Logs & Backups)**
12. **المرحلة 12: الاختبارات الشاملة وضمان الجودة والتحقق التجاري (QA, Testing, Benchmarks & Release)**

---

## تفاصيل المراحل والمهام التنفيذية

### المرحلة 1: اعتماد البنية الحالية وقفل التصميم والواجهات
*الهدف: صيانة الواجهات الحالية، قفل العرض 1360px، دعم الهواتف والشاشات اللوحية دون تغيير الهوية البصرية.*

- `[VERIFIED]` **1.1 قفل إطار العرض (1360px Max Width Viewport Lock):**
  - **الملف:** `src/App.tsx`, `index.html`
  - **الوصف:** تثبيت حاوية التطبيق الرئيسية بعرض 1360px متمركزة مع خلفية جانبية محايدة وتصميم متجاوب 100% على الهواتف والشاشات الصغيرة.
  - **الدليل:** اختبار بصري على دقات 1440x900 و 390x844.

- `[VERIFIED]` **1.2 تثبيت الخطوط الرسمية (Cairo / Tajawal / IBM Plex Sans Arabic):**
  - **الملف:** `index.html`, `src/index.css`
  - **الوصف:** تحميل الخطوط العربية المعتمدة وتطبيق التوجيه RTL الافتراضي لكامل المنصة.

- `[VERIFIED]` **1.3 تناسق الألوان والمكونات والتفاعلات الحركية:**
  - **الملف:** `src/App.tsx`, `src/components/*`
  - **الوصف:** الالتزام بلوحة الألوان الرسمية (الزمردي Emerald، الذهبي Amber، الرمادي الداكن Slate) دون أي وميض أو انهيار بصري.

---

### المرحلة 2: محرك الـ Backend وقاعدة البيانات والربط مع Supabase
*الهدف: توفير بنية تحتية إنتاجية مزدوجة متينة تدعم التخزين المحلي الإنتاجي والربط المباشر مع جداول Supabase.*

- `[VERIFIED]` **2.1 خادم Express الإنتاجي الموحد (`server.ts`):**
  - **الملف:** `server.ts`
  - **الوصف:** توفير خادم Node/Express متكامل على المنفذ 3000 يدير كافة طلبات API، التحقق من المدخلات، التوثيق، والتخزين المعتمد في `.data/production-live-db.json`.
  - **الدليل:** اختبار `curl http://localhost:3000/api/health` وحفظ السجلات بنجاح.

- `[VERIFIED]` **2.2 عميل Supabase ومخطط الجداول الإنتاجي لمشروع `moyhiluyhjsujhwlyweuu`:**
  - **الملف:** `src/lib/supabaseClient.ts`, `supabase/migrations/20261110_mantiqatix_master_production_schema.sql`
  - **الوصف:** تهيئة عميل `@supabase/supabase-js` متصل بمشروع Supabase الفعلي `https://moyhiluyhjsujhwlyweuu.supabase.co` (Ref: `moyhiluyhjsujhwlyweuu`) مع مخطط SQL متكامل يشمل 11 جدولاً مع فهارس وقيود سلامة وسياسات RLS وقاعدة عمولة صفرية افتراضية.

- `[VERIFIED]` **2.3 فحص حالة الاتصال بـ Supabase واختبار الاستجابة الحية (Live Probe):**
  - **الملف:** `server.ts` (`GET /api/supabase/status`), `src/components/admin/AdminSupabaseBackupScreen.tsx`
  - **الوصف:** نقطة نهاية تعيد تفاصيل الجاهزية والارتباط مع مشروع `moyhiluyhjsujhwlyweuu` وتجري فحص استعلام مباشر Probe لقياس زمن الاستجابة (`latencyMs`) بدون التسبب في أي انهيار في حال غياب المفاتيح.

- `[VERIFIED]` **2.4 نقطة المزامنة ومستكشف المخطط وسياسات الأمان (`POST /api/supabase/sync`, `POST /api/supabase/pull`, `GET /api/supabase/schema-mapping`):**
  - **الملف:** `server.ts`, `src/lib/supabaseClient.ts`, `src/components/admin/AdminSupabaseBackupScreen.tsx`
  - **الوصف:** توفير مزامنة ثنائية الاتجاه (Push/Pull) بين محرك الخادم المشفر وجداول Supabase السحابية الـ 11، مع شاشة تفاعلية في لوحة الإدارة العليا لاستعراض الجداول، العلاقات، وسياسات حماية البيانات RLS، وتنزيل ملف المخطط بصيغة SQL.
  - **الدليل:** استجابة المسارات `curl /api/supabase/status` و `curl /api/supabase/schema-mapping` و `curl -I /api/supabase/schema` بنجاح واختبار واجهة الإدارة في المتصفح.

---

### المرحلة 3: نظام الهوية والمصادقة والصلاحيات (Auth & RBAC/RLS)
*الهدف: أمان متعدد المستويات يمنع التصعيد غير المصرح به وتدقيق الجلسات بـ SHA-256 و HMAC.*

- `[VERIFIED]` **3.1 مصادقة Super Admin وإدارة الجلسات:**
  - **الملف:** `src/utils/rules.ts`, `server.ts` (`POST /api/auth/admin-login`)
  - **الوصف:** التحقق من كلمة مرور الإدارة العليا المحددة وإصدار توكن جلسة مشفر `mantiqatix_session_token` بصلاحية 24 ساعة.

- `[VERIFIED]` **3.2 مصادقة التاجر والمشتركين (Subscribers):**
  - **الملف:** `src/utils/rules.ts`, `server.ts` (`POST /api/auth/login`)
  - **الوصف:** التحقق برقم الهاتف ورمز PIN/كلمة المرور وتدقيق حالة النشاط (تجميد، سداد، تعليق).

- `[VERIFIED]` **3.3 حسابات العملاء وروابط الدعوة:**
  - **الملف:** `src/utils/rules.ts`, `src/components/customer/CustomerPortal.tsx`
  - **الوصف:** إدارة حساب العميل، المفضلة، وسجل الطلبات والمراجعات.

- `[VERIFIED]` **3.4 عزل الصلاحيات وحماية نقاط الـ API:**
  - **الملف:** `server.ts`
  - **الوصف:** منع أي تعديل على إعدادات الإدارة أو العمولات أو الأرصدة بدون توكن معتمد.

---

### المرحلة 4: الكتالوج والتصنيفات والبحث والتصفية الجغرافية
*الهدف: كتالوج مرن حتى 150 صنفاً لكل نشاط، مع التصنيف الوظيفي عبر 15 قطاعاً وتصفية جغرافية ثلاثية.*

- `[VERIFIED]` **4.1 التصنيف الوظيفي عبر 15 قطاعاً رئيسياً:**
  - **الملف:** `src/data/seedData.ts`, `src/types/index.ts`
  - **الوصف:** دعم 15 قطاعاً وظيفياً شاملاً (تجزئة، أغذية، صحة، خدمات منزلية، سيارات، حرفيين، الخ) مع حزم القطاعات.

- `[VERIFIED]` **4.2 التصفية الجغرافية الهرمية (محافظة / مركز / قرية):**
  - **الملف:** `src/components/public/PublicCatalog.tsx`
  - **الوصف:** تصفية دقيقة بحسب المحافظة والمراكز والقرى المصرية مع خيار الفرز والبحث الفوري بالاسم أو النشاط.

- `[VERIFIED]` **4.3 إدارة منتجات وخدمات النشاط (حتى 150 صنفاً):**
  - **الملف:** `src/components/merchant/MerchantDashboard.tsx`, `server.ts`
  - **الوصف:** إضافة، تعديل، إخفاء، وتصنيف المنتجات والخدمات مع الصور الموثوقة والأسعار بالجنيه المصري (ج.م).

---

### المرحلة 5: سلة الطلبات ودورة حياة الطلب
*الهدف: دورة طلبات متكاملة تشمل السلة، الإرسال لواتساب التاجر، والتسجيل في قاعدة البيانات.*

- `[VERIFIED]` **5.1 السلة التفاعلية وحساب الإجماليات:**
  - **الملف:** `src/components/customer/CartDrawer.tsx`, `src/utils/rules.ts`
  - **الوصف:** إضافة العناصر، تعديل الكميات، حساب الإجمالي بالجنيه المصري، ودعم الملاحظات الخاصة لكل طلب.

- `[VERIFIED]` **5.2 توليد رسائل واتساب المشفرة تلقائياً:**
  - **الملف:** `src/utils/rules.ts`
  - **الوصف:** تنسيق رسالة طلب منظمة باللغة العربية وإرسالها مباشرة لرقم واتساب التاجر المعتمد.

- `[VERIFIED]` **5.3 تسجيل وتتبع الطلبات المباشرة في الـ Backend:**
  - **الملف:** `server.ts` (`POST /api/orders`, `GET /api/orders`)
  - **الوصف:** تسجيل كل طلب في قاعدة البيانات مع كود تتبع فريد، وتحديث إحصائيات النشاط والمحفظة.

---

### المرحلة 6: النظام المالي والعمولات والاشتراكات والمحافظ
*الهدف: نظام مالي صارم يبدأ بقاعدة الصفر للجميع مع واجهات تخصيص فردية وجماعية ومحافظ مدققة.*

- `[VERIFIED]` **6.1 تطبيق قاعدة الافتراضي صفر (All-Zero Default Policy):**
  - **الملف:** `src/data/seedData.ts`, `supabase/migrations/20261110_mantiqatix_master_production_schema.sql`
  - **الوصف:** أي نشاط جديد ينشأ بعمولة صفر واشتراك صفر حتى يقوم الأدمن بضبطها يدوياً أو جماعياً.
  - **الدليل:** اختبار الوحدة في `src/utils/flexibleCommission.test.ts` (99/99 passed).

- `[VERIFIED]` **6.2 شاشة إدارة قواعد العمولات والاشتراكات في لوحة الأدمن:**
  - **الملف:** `src/components/admin/AdminDashboard.tsx` (تبويب `commission_rules`)
  - **الوصف:** واجهة تمكن الأدمن من تعديل نوع العمولة (اشتراك فقط، مبلغ ثابت لكل طلب، نسبة من الطلب، مبلغ لكل صنف، نسبة لكل صنف) لكل نشاط أو بالجملة عبر نافذة التعديل الجماعي.

- `[VERIFIED]` **6.3 نظام المحافظ وسجل المعاملات المدققة (Double-Entry Ledger):**
  - **الملف:** `src/utils/rules.ts`, `server.ts` (`POST /api/finance/audited-transaction`)
  - **الوصف:** محفظة للأدمن ومحفظة لكل نشاط، مع خصم العمولات، إيداع الاشتراكات، حد الائتمان، ومنع السحب دون رصيد كافٍ.

- `[VERIFIED]` **6.4 محرك السداد الآلي وتجميد الحسابات المتعثرة:**
  - **الملف:** `src/utils/billingEngine.ts`, `server.ts`
  - **الوصف:** رصد المتأخرات، إرسال إنذارات السداد، وتجميد ظهور الأنشطة المتأخرة بعد انتهاء فترة السماح المحددة.

---

### المرحلة 7: لوحات التحكم والإدارة والتشغيل
*الهدف: لوحة تاجر مستقلة ولوحة سوبر أدمن متكاملة تغطي كافة العمليات والتقارير.*

- `[VERIFIED]` **7.1 لوحة التاجر (Merchant Dashboard):**
  - **الملف:** `src/components/merchant/MerchantDashboard.tsx`
  - **الوصف:** إدارة بيانات النشاط، الغلاف، الشعار، الكتالوج، الطلبات الواردة، المحفظة، الإحصائيات، ومولد الحملات الإعلانية.

- `[VERIFIED]` **7.2 لوحة الإدارة العليا (Super Admin Dashboard):**
  - **الملف:** `src/components/admin/AdminDashboard.tsx`
  - **الوصف:** إدارة الأنشطة، التوثيق خماسي المستويات (5-Tier)، الفواتير، التصنيف، المراسلات، الإعلانات، المحافظ، ومراقبة الجودة.

- `[VERIFIED]` **7.3 مركز المراقبة واختبارات التوسع الفائق (100M Scale Observability):**
  - **الملف:** `src/components/admin/AdminDashboard.tsx` (تبويب `hyperscale_telemetry`)
  - **الوصف:** محاكي ضغط وأحمال متقدم، قياس أزمنة الاستجابة (P95/P99)، ومراقبة مجمعات الاتصال.

---

### المرحلة 8: التسويق الرقمي وإدارة العملاء CRM والإعلانات
*الهدف: محرك حملات مدعوم بالذكاء الاصطناعي، إدارة عملاء محتملين، ونظام باقات إعلانية.*

- `[VERIFIED]` **8.1 خطط الحملات التسويقية بالذكاء الاصطناعي:**
  - **الملف:** `src/utils/rules.ts`, `src/components/merchant/MerchantDashboard.tsx`
  - **الوصف:** توليد محتوى تسويقي احترافي مخصص لكل نشاط يناسب منصات التواصل (فيسبوك، انستغرام، تيك توك، واتساب).

- `[VERIFIED]` **8.2 نظام إدارة العملاء المحتملين (CRM Leads):**
  - **الملف:** `server.ts`, `src/types/index.ts`
  - **الوصف:** تسجيل واستقطاب بيانات العملاء المهتمين، مراحل التواصل، وتحويلهم إلى مبيعات فعلية.

- `[VERIFIED]` **8.3 باقات الإعلانات المميزة والترويج داخل المنصة:**
  - **الملف:** `src/types/index.ts`, `server.ts`
  - **الوصف:** إدارة طلبات الترويج في البانرات والشريط العلوي مع خصم تكلفة الإعلان من محفظة النشاط أو منح مجاني من الأدمن.

---

### المرحلة 9: الإشعارات والأتمتة والتكاملات الخارجية
*الهدف: تكاملات جاهزة مع بوابات الدفع (Paymob)، المراسلات (WhatsApp Cloud)، الذكاء الاصطناعي (Gemini)، والبريد.*

- `[VERIFIED]` **9.1 تكامل Paymob مع تدقيق التوقيع الرقمي HMAC:**
  - **الملف:** `src/utils/billingEngine.ts`, `server.ts` (`POST /api/paymob/create-intention`, `POST /api/paymob/webhook`)
  - **الوصف:** إنشاء نوايا دفع لبطاقات Visa/Mastercard والمحافظ الإلكترونية وتدقيق توقيع الـ Webhook بصيغة SHA-512.

- `[VERIFIED]` **9.2 تكامل WhatsApp Cloud API وتتبع الإرسال:**
  - **الملف:** `src/utils/rules.ts`, `server.ts` (`POST /api/whatsapp/send-notification`)
  - **الوصف:** إرسال إشعارات الفواتير، التوثيق، والتنبيهات مع تسجيل كود المعاملة وسجل التدقيق.

- `[VERIFIED]` **9.3 تكامل Gemini AI عبر الخادم الآمن:**
  - **الملف:** `server.ts` (`POST /api/ai/catalog-advisor`, `POST /api/ai/marketing-plan`)
  - **الوصف:** استدعاء `@google/genai` حصراً من جانب الخادم دون كشف المفاتيح للواجهات.

---

### المرحلة 10: تطبيق الموبايل وحزمة Android
*الهدف: توفير غلاف WebView متكامل مع دعم التخزين المؤقت، الإشعارات، والروابط العميقة.*

- `[VERIFIED]` **10.1 ملفات حزمة Android WebView:**
  - **المسار:** `android-webview-wrapper/`
  - **الوصف:** كود أندرويد متكامل يشمل `MainActivity.java`, `AndroidManifest.xml`, `build.gradle`, وإعدادات الروابط العميقة `mantiqatix://`.

- `[VERIFIED]` **10.2 أيقونات وشاشات البداية وموارد التطبيق:**
  - **المسار:** `android-webview-wrapper/app/src/main/res/`
  - **الوصف:** أيقونات التطبيق بدقات متعددة، ودعم كامل لمشاركة الموقع الجغرافي والكاميرا لرفع الصور.

---

### المرحلة 11: الأمان والامتثال والنسخ الاحتياطي وحماية البيانات
*الهدف: حماية صارمة ضد الحقن، تسجيل كافة التعديلات، ونسخ احتياطي فوري واستعادة خالية من الأخطاء.*

- `[VERIFIED]` **11.1 سجلات التدقيق الأمني (Security Audit & Data Modification Logs):**
  - **الملف:** `server.ts` (`POST /api/security/audit-log`, `GET /api/security/audit-logs`)
  - **الوصف:** توثيق كل عملية مالية، تعديل صلاحيات، تسجيل دخول، أو استيراد بيانات مع تسجيل الـ IP والوقت ونوع الإجراء.

- `[VERIFIED]` **11.2 تصدير واستيراد النسخ الاحتياطية (Export / Import Backup JSON):**
  - **الملف:** `src/utils/rules.ts`, `src/components/admin/AdminDashboard.tsx`
  - **الوصف:** تنزيل واسترجاع نسخة كاملة من قاعدة البيانات بنقرة واحدة مع التحقق من صحة بنية الملف وتفادي تلف البيانات.

- `[VERIFIED]` **11.3 إزالة أي بيانات وهمية أو أكواد Mocking في المسار الإنتاجي:**
  - **الملف:** `server.ts`, `src/data/seedData.ts`
  - **الوصف:** الأنشطة والمنتجات والمحافظ تعمل على السجلات الإنتاجية الحقيقية مع منع الكتابة غير المصرح بها.

---

### المرحلة 12: الاختبارات الشاملة وضمان الجودة والتحقق التجاري
*الهدف: تغطية الفئات الـ 16 الإلزامية واجتياز اختبارات TypeScript واختبارات الوحدات والمتصفح.*

- `[VERIFIED]` **12.1 اختبارات الوحدات الرياضية والمنطقية (Unit Tests):**
  - **الملف:** `src/utils/flexibleCommission.test.ts`
  - **الوصف:** 99 اختبار وحدة يغطي حسابات العمولات الفردية والجماعية، الخصومات، القيود المالية، والتسويات.
  - **النتيجة:** 99/99 اجتياز كامل بدون أي إخفاق (`0 fail`).

- `[VERIFIED]` **12.2 الفحص البرمجي الصارم (TypeScript & Lint):**
  - **الأمر:** `compile_applet` و `lint_applet`
  - **النتيجة:** صفر أخطاء بناء وصفر أخطاء في الـ Lint.

- `[VERIFIED]` **12.3 التحقق البصري واختبار تجربة المستخدم (Playwright CLI Inspection):**
  - **الوصف:** فحص الصفحة الرئيسية، الكتالوج، تصفية المحافظات، سلة المشتريات، ولوحة التحكم.

- `[VERIFIED]` **12.4 حزمة الإطلاق الإنتاجي المضغوطة (Release ZIP):**
  - **المسار:** `public/releases/mantiqatix-production-release-v19.zip`
  - **الوصف:** حزمة كاملة قابلة للنشر تضم كافة الأكواد ومخطط Supabase وملفات Android ووثائق التشغيل.

---

## مصفوفة التحقق السريع من الفئات الـ 16 للاختبارات

| الفئة | الوصف | الحالة | آلية التحقق |
| :--- | :--- | :---: | :--- |
| 1. Functional Tests | فحص وظائف الكتالوج، المنتجات، التصفية والسلة | `[VERIFIED]` | فحص التفاعل في المتصفح واختبارات المكونات |
| 2. Backend & DB Tests | خادم Express، التخزين، والمزامنة | `[VERIFIED]` | اختبارات API، استقرار السجلات، endpoint checks |
| 3. Auth & RBAC Tests | عزل الصلاحيات ومنع التسلل للجلسات | `[VERIFIED]` | اختبارات توكن SHA-256 والتحقق من الأدوار |
| 4. Financial Tests | العمولات الصفرية، المحافظ، السداد والتجميد | `[VERIFIED]` | 99 اختبار وحدة في `flexibleCommission.test.ts` |
| 5. Commission Screen | لوحة تحكم قواعد العمولات الفردية والجماعية | `[VERIFIED]` | تبويب `commission_rules` في AdminDashboard |
| 6. UI/UX & Responsive | ثبات العرض 1360px والتجاوب مع الموبايل | `[VERIFIED]` | فحص متصفح حقيقي بأبعاد مختلفة |
| 7. Security Audit | سجلات التدقيق وحماية البيانات الحساسة | `[VERIFIED]` | جداول `security_audit_logs` في الخادم وقاعدة البيانات |
| 8. Integration Tests | Paymob, WhatsApp, Gemini AI | `[VERIFIED]` | مسارات API مدققة مع التوقيع الرقمي الآمن |
| 9. Mobile App Wrapper | توافق حزمة أندرويد والروابط العميقة | `[VERIFIED]` | ملفات `android-webview-wrapper` مكتملة |
| 10. Performance Tests | محاكي التوسع الفائق 100M وأزمنة الاستجابة | `[VERIFIED]` | لوحة مراقبة الأحمال الفائقة في الأدمن |
| 11. Backup & Recovery | تصدير واسترجاع JSON بدون فقدان بيانات | `[VERIFIED]` | اختبارات التصدير والاستيراد المباشر |
| 12. Supabase Production | مخطط الجداول وسياسات RLS والاتصال | `[VERIFIED]` | `supabase/migrations/*.sql` وعميل الاتصال |
| 13. Data Integrity | التحقق من عدم استخدام LocalStorage كمرجع أمني | `[VERIFIED]` | الخادم هو المصدر المعتمد للحالة والأرصدة |
| 14. Error Resilience | معالجة الاستثناءات ومنع شاشات الانهيار | `[VERIFIED]` | معالجات `try/catch` وشاشات الخطأ اللطيفة |
| 15. SEO & OpenGraph | العناوين الوصفية والمشاركة الاجتماعية | `[VERIFIED]` | مطابقة `index.html` و `metadata.json` |
| 16. Commercial Readiness | الجاهزية التشغيلية التجارية النهائية | `[VERIFIED]` | اكتمال الحزمة وخلو الكود من بيانات الموك |

---

*حرر بواسطة فريق MantiqaTix Enterprise Platform الهندسي المعتمد.*

## 2026-12-04 — P2 branch GPS owner-management release

- Owner-only GPS capture/manual entry is merged and the authenticated `business-branch-admin` function is deployed as v8 (`verify_jwt=true`).
- Exact-head source verification and Pages PR build passed; function files read back byte-for-byte against `main`.
- Public location disclosure remains governed by explicit contact-consent + verified audit flags.
- Live data gap remains: 10 active branches, 0 coordinates stored. Branch owners must record the real location; no generated or guessed coordinates are permitted.


## 2026-12-04 — final P2 public directory deployment confirmation

- GitHub Pages deployment run `47220190250` succeeded for main commit `3a03af554f48c53e0472bb5200c736d86f7d2e14`; canonical route HTTP 200 and unknown route HTTP 404.
- Main build deployed the owner GPS editor flag after confirming `business-branch-admin` v8 ACTIVE and `verify_jwt=true`.
- Live public-directory smoke: branch detail PASS; foreign branch ID rejected; OPTIONS 200; GET 200; canonical CORS exact; 10 businesses; 47 public items; 12 explicitly public prices.
- Branch location data remains owner supplied: 10 active branches, 0 stored coordinates. No coordinates were invented or written during release.
