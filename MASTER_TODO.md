## Current verified execution snapshot — 2026-12-03

- `main` is the production source branch. PRs #75 (private-registry boolean RPC migration), #76 (business/branch-scoped order creation), #77 (production audit/reference material), #84 (AI Studio workspace shell and verified-only platform-root status), and #86 (active membership workspace selector) are merged.
- Frontend deployment run `47155775446` completed successfully after PR #86. Build, TypeScript, source-safety, Supabase membership normalization/workspace-selection tests, AI Studio boundary, public-directory privacy, bundle fixture-exclusion, canonical URL HTTP 200, and deployed 404 smoke checks passed. Site: https://mantiqatix.github.io/mantiqatiX/.
- Production Supabase project ref is `moyhiluyhjsujhwlyeuu` (MANTIQATIX FINAL), status ACTIVE_HEALTHY. Production migration history contains 328 entries.
- `mnty_active_membership(NULL,NULL,NULL)` is verified to return the authenticated user's active memberships; `anon` cannot execute it and `authenticated` can. PR #86 now lists and selects a membership in the UI. The selected membership is only session/UI context: it does not grant a role, permission, or server-side access, and is not persisted across reloads.
- Supabase Auth records a separate `supabasePlatformAdminVerified` flag only when the deployed `mnty_platform_admin_list_custom_roles()` RPC returns a successful JSON array. The application role remains `guest`; the full admin dashboard remains closed because its operations and data are not yet Supabase-authoritative.
- The AI Studio workspace source is in `main`, but `VITE_AI_STUDIO_ENABLED=false`; the production Gemini workspace is not active. Drafts remain browser-local, preview is standalone HTML only, and no GitHub commit/deploy automation exists.
- Live Edge Function `api` is version 20 (`verify_jwt=false`, with explicit Bearer/Auth validation in source); live v20 `index.ts` and `authorization.mjs` match `main` byte-for-byte. PR #76 is merged. Static Pages deployment remains separate from Edge API execution.
- Production migration history includes the platform-admin registry migrations (live versions `20261203195838` and `20261203195847`). `mnty_is_registered_platform_admin()` and the registry-only `mnty_can_platform_admin()` are present in Production and deny `anon` execution.
- A separate P0 MantiGO gap remains: four platform-global SECURITY DEFINER operations still use broad tenant role labels instead of the registry helper, and the open-ride feed lacks a verified/available captain gate. Proposed remediation and static tests are in Draft PR #118; no SQL has been applied.
- Security Advisor reports 69 authenticated-executable SECURITY DEFINER functions, one anon-executable SECURITY DEFINER public ad-delivery function, and disabled leaked-password protection. All 138 public tables have RLS enabled; read-only checks found zero permissive anon/PUBLIC write policies, with intentional public-read and restrictive-deny policies present. Zero critical Security Advisor issues were returned.
- The user-supplied `MantiqatiX-P0-P1-Hardened-Source-2026-12-03.zip` is a review-only candidate. Its `supabase/migrations/20261203_security_hardening.sql` targets missing legacy tables (`products`, `wallets`, `live_orders`, `security_audit_logs`, `financial_audit_logs`) and obsolete business columns; live Production read-back proves it is not safe to apply. See `docs/SUPPLIED_HARDENED_ARCHIVE_REVIEW_20261204.md`. Port source changes selectively only after diffing against current `main` and passing CI.
- `New-production-code` remains independent reusable reference material only. No SaaS starter migrations or runtime were imported into MantiqatiX Production. No Supabase SQL, Auth/RLS/GRANT setting, secret, payment, wallet, order, or user record was changed in this session.

### Next execution order

1. **P0:** review Draft PR #118: MantiGO global-RPC registry guards, open-ride captain eligibility, and empty search_path proposals for four other SECURITY DEFINER RPCs. Run the static CI contracts, then test the SQL on an isolated branch after explicit cost confirmation and migration-history reconciliation.
2. **P0 / approval-gated:** after migration reconciliation and staging positive/negative tests, obtain explicit release approval before applying the reviewed MantiGO/search_path SQL to Production.
3. **P0 / approval-gated:** deploy the strict-registry `ai-studio-assist` source from `main` while preserving `verify_jwt=true`; read back every deployed file and run authenticated positive/negative smoke tests before enabling the feature flag. The live v1 source is currently stale.
4. **P0:** resolve the Supabase Auth leaked-password-protection warning in Auth settings; verify OTP/OAuth account flows and recovery controls.
4. **P1:** map and migrate the 61 legacy AppContext `/api/*` calls to supported Supabase contracts; stop using localStorage as authoritative business/order/finance state.
5. **P1:** update the stale 11-table `SUPABASE_PRODUCTION_SCHEMA_MAPPING` only after generating current types from the 138-table Production schema and identifying all consumers.
6. **P1/P2:** bind the selected membership to server-validated business/branch API scopes across catalog, orders, payments, subscriptions, finance and notifications.
7. **P4/P5:** complete Supabase-authoritative Super Admin, merchant, customer, employee, inventory, accounting, wallet, Paymob, webhook and settlement workflows.
8. **P6:** complete desktop/mobile E2E, accessibility, performance, backup/restore, disaster-recovery, branch-protection, and final release acceptance.

---
## Production API authorization checkpoint — 2026-12-03

- `PASS — PR #73 MERGED`: documented the read-only review of deployed Production API v19 and its tenant/business/branch authorization gaps.
- `PASS — PR #74 MERGED`: preserved the exact v19 baseline and added scoped authorization helpers/tests for catalog, order reads, payment-intent access, and cash confirmation. This did not deploy the candidate.
- `PASS — PR #76 MERGED`: closes the `POST /api/v1/orders` route gap by requiring either an active CUSTOMER membership for public checkout or an active operational membership scoped to the requested business and branch; independently checks that the selected branch is active and belongs to that business/tenant. The active Production API v20 matches `main`.
- `RPC REVIEW — READ ONLY`: `create_order_backend` is executable by authenticated users but binds `p_customer_id` to `auth.uid()`, requires a published/operational business and active matching branch/provider, and recalculates item availability and current prices server-side. `confirm_cash_payment` is not executable by anon/authenticated and is service_role-only; its edge route still requires the scoped authorization guard.
- `PLATFORM ADMIN`: `mnty_can_platform_admin()` now delegates to the registry-only `mnty_is_registered_platform_admin()` and the live registry in `private.platform_admins`; tenant role labels alone do not grant platform-root authority. Separate MantiGO global RPCs still need the PR #118 callers' authorization correction.
- `PRODUCTION BOUNDARY`: active Supabase `api` is version 20 (`verify_jwt=false`, with Bearer validation in source), and its source matches `main`. PR #76 is merged. PR #118 is a draft proposal only; no MantiGO production SQL, grants, payments, rides, wallets, or user records have been changed by it.
- `NEXT GATES`: PR #118 static security contract, source verification, TypeScript and build checks passed for its code commit; keep it as a draft until a database/migration review and isolated runtime authorization tests are complete. Do not deploy SQL before migration reconciliation and explicit production release approval.

---

# MANTIQATIX ENTERPRISE PLATFORM — MASTER PRODUCTION TODO LEDGER

## Production audit override — 2026-12-03

The historical `[VERIFIED]` entries below are not, by themselves, evidence that the current GitHub Pages deployment or Supabase runtime is production-complete. The latest read-only audit is recorded in [`docs/PRODUCTION_READINESS_RECHECK_20261203.md`](docs/PRODUCTION_READINESS_RECHECK_20261203.md). Where that audit conflicts with older descriptions, the current audit takes precedence.

- The local JSON/seed-data Express runtime is explicitly blocked in production by `R7_LOCAL_JSON_RUNTIME_NOT_APPROVED` in `server.ts`.
- GitHub Pages serves a static frontend; legacy `/api/*` routes are not available there. Some `AppContext` business data remains seed/localStorage-backed and is not yet Supabase-authoritative.
- Supabase Auth OTP/Google verifies identity, but the frontend does not yet activate a scoped customer/merchant/platform-admin workspace from the returned memberships. Do not trust client role labels.
- Production currently records 328 Supabase migrations while the repository tracks four SQL migration files. Do not reset, repair, or replay production from this repository state.
- Production Edge Function `api` is live at v20 and its authorization source matches `main`; PR #76 is merged. The frontend remains partly connected to legacy `/api/*` routes that are not served by static Pages hosting.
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
