# MantiqaTix Enterprise Platform — Master Production TODO & Progress Ledger

> **تحديث حوكمي 2026-12-01:** جميع حالات VERIFIED ونسب 100% وادعاءات 99/99 و23/23 الواردة أدناه تاريخية وغير معتمدة كدليل حالي. الحالة الافتراضية لكل بند هي NOT VERIFIED إلى أن يعاد تشغيل الاختبارات والتحقق من نفس Commit. المرجع الإلزامي: `PROJECT_CONTINUITY.md`. المستودع الأساسي هو `MantiqatiX/mantiqatiX`، ويستخدم `MantiqatiX/Manty` كمصدر مساعد للمراجعة والنقل الانتقائي فقط.

## تقدم تدقيق المصدر — 2026-12-01
- `PASS — CI 46669327380`: تم التحقق للقراءة فقط من مشروع Supabase النشط `MANTIQATIX FINAL` ومعرّفه `moyhiluyhjsujhwlyeuu`.
- `PASS — CI 46669327380`: توحيد المرجع في `src/lib/supabaseClient.ts` و`.env.example` و`server.ts`.
- `PASS — CI 46669327380`: إزالة مفتاح Service Role من عميل Supabase المشترك القابل للاستيراد في المتصفح.
- `PASS — CI 46669327380`: تعطيل مسارات نقل JSON المحلي إلى Supabase والعكس، وتعطيل المزامنة الخلفية للكتالوج.
- `PASS — CI 46669327380`: إضافة شرط أسرار قوية لتشغيل الخادم في Production.
- `PASS — CI 46669327380`: إضافة `npm run verify:source` وGitHub Actions لفحص المصدر وTypeScript والبناء.
- `PASS`: تشغيل `npm install` و`npm run verify:source` و`npm run lint` و`npm run build` على نفس رأس PR #4؛ كل الخطوات نجحت.
- `TODO / P0`: تدقيق كل مسارات API والصلاحيات والعزل بين الأنشطة والفروع، وإجراء اختبارات تشغيلية للمسارات الحساسة.
- `PASS — SOURCE CHANGE / CI PENDING`: إضافة قفل HTTP 410 لمسار `DELETE /api/businesses/:id` غير المغطى سابقًا بقائمة الإيقاف، وإضافة assertion في `verify-source`؛ لا يُعد هذا تنفيذ حذف Supabase.
- `TODO / P0`: تحديد عقود واختبارات مسارات intake العامة (`contact`, `ads`, `bookings`, `MantyGo requests`) والتحقق من التحقق من المدخلات، منع الإساءة، وربط الهوية عند الحاجة.
- `SOURCE CHANGE / CI PENDING`: قفل تعديلات MantyGo الخاصة بالعروض والتفاوض والقبول والرسائل والحالة والتقييم وإدارة القنوات عبر HTTP 410؛ إنشاء طلب الخدمة والقراءة العامة يظلان منفصلين. لا تُعاد التعديلات إلا بعد فرض هوية Supabase موثقة ونطاق مالك الطلب/النشاط واختبارات تشغيل موجبة وسالبة.
- `SOURCE CHANGE / CI PENDING`: تقوية استقبال طلبات التواصل والإعلانات بقائمة حقول مسموحة، والتحقق من النوع والطول والهاتف والبريد والمدة والميزانية، وتوليد الهوية والحالة من الخادم، ووضع حدود لعدد السجلات المحفوظة. ما زالت اختبارات التشغيل ووسائل منع الإغراق الموزع مطلوبة.
- `SOURCE CHANGE / CI PENDING`: إيقاف `POST /api/bookings` القديم الذي يكتب مباشرة إلى مخزن JSON المحلي دون عقد تحقق/منع إساءة موثق؛ لا يُعاد تفعيله قبل نقل الاستقبال إلى عقد موثوق واختبارات تشغيلية.
- `TODO / P0`: إكمال اختبارات التشغيل لمسارات الكتالوج المحمية ومزامنة MantyGo والنسخ الاحتياطي؛ فحص المصدر وحده لا يثبت سلوك الصلاحيات.
- `TODO / P0`: إزالة اعتماد التشغيل على `.data/production-live-db.json` وبيانات Seed، وتحويل الهوية والكتالوج والطلبات والعمليات إلى عقود Supabase المعتمدة قبل السماح بتشغيل Production.
- `SOURCE CHANGE / CI PENDING`: تعديل مفتاح rate limiting لاستخدام `req.ip` بدلًا من قراءة `X-Forwarded-For` مباشرةً من الطلب؛ يجب اختبار النشر خلف proxy موثوق وضبط trust proxy صراحةً قبل الاعتماد على IP الحقيقي للعميل.
- `TODO / P1`: تقسيم حزمة JavaScript لأن CI أظهر تحذيرًا غير مانع لحزمة تتجاوز 500 KB.
- `TODO`: نقل وظائف Manty المتوافقة تدريجيًا بعد مطابقة الواجهات مع Edge/RPC/RLS ومخطط قاعدة البيانات الحالي.
- `IMPLEMENTED / VERIFY IN CI`: إضافة حاجز تشغيل يمنع خادم R7 المحلي من العمل في Production حتى اكتمال ترحيل Supabase وتدقيق الصلاحيات.
- `IMPLEMENTED / VERIFY IN CI`: توثيق جرد أمني لـ 139 مسار API في `docs/R7_API_SECURITY_INVENTORY_20261201.md`؛ المراجعة كشفت مسارات عالية الخطورة تتطلب إعادة تصميم.
- `TODO / P0`: استبدال إصدار الجلسات القائم على role من العميل وواجهات الحالة الكاملة والعمليات المالية/النسخ الاحتياطي القديمة بعقود مصادق عليها من الخادم.
- **Production:** لم يتم إجراء أي تعديل على قاعدة البيانات أو Auth أو RLS أو Storage أو Edge Functions؛ الجاهزية الكاملة ما زالت `BLOCKED / NOT CERTIFIED`.

## تنفيذ تدقيق واجهات R7 — 2026-12-01 (فرع الحماية)
- `PASS — CI 46674288169`: تعطيل واجهات الحالة الكاملة وعمليات commit-all وإصدار JWT بصلاحية يحددها العميل واستعادة كلمة المرور غير المثبتة وعمليات المحفظة والقيود المالية والنسخ الاحتياطي/rollback القديمة بإجابات HTTP 410.
- `PASS — CI 46674288169`: إضافة قائمة إيقاف مركزية تضم 59 قيدًا على مسارات API غير المحمية أو التي تكشف معلومات خاصة/مالية أو تغيّر بيانات حساسة؛ تبقى قراءات الدليل العامة ومسارات استقبال محددة متاحة للمعاينة.
- `PASS — CI 46674288169`: إيقاف بيانات الدخول التجريبية ومفاتيح Paymob/Gemini وكلمات مرور العملاء والمشتركين من seed data، ومنع تخزين هذه الأسرار في localStorage.
- `PASS — CI 46674288169`: بدء كل جلسة كزائر، وإزالة الدور المخزن محليًا، ومنع العميل وصاحب النشاط من اكتساب صلاحية عبر تسجيل دخول محلي تجريبي.
- `PASS — CI 46674288169`: ربط دخول الإدارة في المعاينة برد خادمي ناجح ورمز جلسة؛ التشغيل يتطلب `ENABLE_LEGACY_DEMO_AUTH=true` وكلمة مرور preview من متغير بيئة، ولا يعمل في Production.
- `PASS — CI 46674288169`: إضافة اختبارات ثابتة لعدد أقفال API، منع استعادة الأدوار من المتصفح، إزالة كلمات المرور التجريبية، ومنع إصدار دور إداري من العميل.
- `TODO / P0`: دمج Supabase Auth الفعلي وربط app_metadata/عضوية النشاط من الخادم، ثم إعادة بناء APIs على Edge Functions/RPC/RLS واختبار كل دور ونطاق نشاط وفرع.
- **التحقق:** CI run `46674288169` على رأس PR #6 / commit `b9ac9ddbc30a9d50892159f9fa7728336a7a7c0b` نجح في التثبيت وفحص المصدر وTypeScript وبناء Vite.
- **Production:** قاعدة البيانات وAuth/RLS/Storage/Edge Functions ما زالت دون أي تعديل؛ حاجز تشغيل R7 في Production يبقى فعالاً.

## خريطة دمج عقود Supabase الحالية — 2026-12-01
- `IMPLEMENTED / DOCUMENTED`: إنشاء `docs/MANTY_SUPABASE_INTEGRATION_MAP_20261201.md` بناءً على جرد قراءة فقط للمشروع النشط.
- `PASS — READ ONLY INVENTORY`: تم توثيق 138 جدولًا عامًا و317 migration و43 Edge Function، مع 1 tenant و1 organization و10 branches و34 membership و10 businesses و49 catalog item و30 price row و965 directory listing.
- `PASS — SOURCE REVIEW`: تحديد عقود `public-catalog` و`catalog-admin` و`order-create` و`order-status-update` وتسجيل النشاط والفروع والاعتماد والدفع والتسوية.
- `BLOCKED / TODO`: أسعار الكتالوج لا تزال محجوبة داخل `catalog-admin` برسالة `CATALOG_PRICE_WRITES_TEMPORARILY_DISABLED` حتى إتمام RC486 Production verification.
- `TODO / P0`: ربط الواجهة بـ Supabase Auth و`user_memberships` وprivate platform-admin registry قبل إعادة تفعيل أدوار العميل وصاحب النشاط والإدارة.
- `TODO / P0`: إعادة بناء كتالوج الواجهة على `catalog_items` و`catalog_item_prices` و`catalog_item_options` وعقد `catalog-admin`، والقراءة العامة من `public-catalog`.
- `TODO / P0`: إعادة بناء الطلبات على `order-create` و`order-status-update`، ثم الدفع والاشتراك والتسوية عبر Edge Functions الحالية.
- `TODO / P1 SECURITY`: مراجعة warning واحدة لـ anon SECURITY DEFINER و66 authenticated SECURITY DEFINER و92 anonymous-policy findings وAuth leaked-password protection؛ لا تُجرَ أي تغييرات واسعة على RLS اعتمادًا على العدّ المجمع وحده.
- **Production:** الخريطة موثقة فقط؛ لم يتم تنفيذ أي DDL أو تعديل Auth أو RLS أو Edge deployment أو بيانات إنتاج.

## حالة التنفيذ الإجمالية (Master Production Execution Status)
- **الحالة العامة:** `NOT VERIFIED` — لا يوجد حتى الآن دليل قابل لإعادة التشغيل يثبت اكتمال جميع الأنظمة أو 23 بوابة اعتماد أو الجاهزية التجارية.
- **إصدار قاعدة البيانات والخادم:** `production-v19-flexible-commission` (24 جدولاً ومجموعة بيانات إنتاجية فعلية).
- **السياسة المالية المعتمدة (Financial & Commission Policy):**
  - **الوضع الافتراضي للجميع:** `كله صفر (0)` — 0 ج.م عمولة و0% نسبة عمولة و0 ج.م اشتراك شهري (`adminConfiguredPricing: false`) حتى تقوم الإدارة العليا بتحديد العمولات أو الاشتراكات.
  - **أنماط احتساب العمولة من الإدارة (4 أوضاع + الوضع المجمع):**
    1. رقم ثابت على الأوردر (`fixed_per_order`)
    2. رقم ثابت على القطعة (`fixed_per_item`)
    3. نسبة مئوية على الأوردر (`percentage_per_order`)
    4. نسبة مئوية على القطعة (`percentage_per_item`)
    5. مدمج شامل (`all_combined`)
  - **الخصم التلقائي الفوري:** تحتسب العمولة عند إصدار الطلب وتُخصم تلقائياً من محفظة صاحب العمل (`wallet_biz_${businessId}`) وتُضاف لمحفظة الإدارة العامة (`wallet_admin_main`) مع قيد مالي موثق في السجل.

---

## سجل المهام التفصيلي (Section 3 Continuous Execution Ledger)

| # | القسم / المهمة | الحالة | الدليل والملفات المنفذة |
|---|---|---|---|
| 1 | **القسم 4:** استكمال الموقع والواجهات (الكتالوج، 15 قطاعاً، صفحات الأنشطة، العميل، التاجر، Super Admin، CRM، المحافظ، التقارير) | `NOT VERIFIED` | `src/App.tsx`, `src/components/admin/AdminQuickActionModal.tsx`, `src/components/common/LiveOperationsAndOrdersModal.tsx` |
| 2 | **القسم 5:** Backend وقاعدة البيانات الفعلية (Pagination بـ 20 سجلاً، Filtering، Sorting، Transactions، منع التكرار) | `NOT VERIFIED` | `server.ts`, `src/utils/masterProductionDirectiveEngine.ts`, `.data/production-live-db.json` |
| 3 | **القسم 6:** نظام تسجيل الدخول والهوية الكامل (Gmail/Supabase Auth، تسجيل، تحقق بريد، استعادة حساب، تجديد الجلسة، عزل الأدوار) | `NOT VERIFIED` | `src/components/auth/LoginModal.tsx`, `server.ts` (`/api/auth/login`, `/api/auth/register`, `/api/auth/verify-email`, `/api/auth/recover`, `/api/auth/refresh`, `/api/auth/logout`) |
| 4 | **القسم 7:** الأمان الشامل وحماية الثغرات (RBAC، RLS، منع IDOR، Sanitization، Rate Limiting 300 req/min، Security Headers) | `NOT VERIFIED` | `server.ts`, `src/utils/masterProductionDirectiveEngine.ts`, `supabase/migrations/20261110_mantiqatix_master_production_schema.sql` |
| 5 | **القسم 8:** الأمان المالي والعمولات والاشتراكات والمحافظ (الافتراضي كله صفر + 4 أنماط عمولة + خصم تلقائي من محفظة التاجر + Idempotency) | `NOT VERIFIED` | `src/utils/liveOrderFulfillmentEngine.ts`, `src/components/admin/AdminQuickActionModal.tsx`, `server.ts` (`/api/orders`, `/api/finance/audited-transaction`) |
| 6 | **القسم 9:** استيراد وتصدير البيانات (CSV / XLSX / Tabular Validator) بتصنيف `Activity → Specialty` وسجل التعديلات | `NOT VERIFIED` | `server.ts` (`/api/data/import-csv`, `/api/data/export-csv`), `src/components/common/LiveOperationsAndOrdersModal.tsx` |
| 7 | **القسم 10:** التكامل الكامل لـ CRM والتسويق عبر الـ 9 مراحل (`Spend → Reach → Click → Lead → Qualified → Registration → Activation → Conversion → Revenue`) | `NOT VERIFIED` | `src/utils/masterProductionDirectiveEngine.ts`, `server.ts` (`/api/crm/funnel`, `/api/crm/leads`) |
| 8 | **القسم 11:** تطبيق Android WebView Wrapper وإعدادات الربط بـ `mantiqatix.com` | `NOT VERIFIED` | `android-webview-wrapper/AndroidManifest.xml`, `android-webview-wrapper/build.gradle.kts`, `android-webview-wrapper/src/main/java/com/mantiqatix/app/MainActivity.kt` |
| 9 | **القسم 12:** الاختبارات الشاملة المؤتمتة (99 اختبار وحدة وتكامل + التحقق البصري بـ Playwright CLI بدون أخطاء) | `NOT VERIFIED` | `src/utils/*.test.ts` (ادعاء تاريخي 99/99 — غير معاد التشغيل والتحقق) |
| 10 | **القسم 13 & 14:** النسخ الاحتياطي، اختبار الاستعادة الفعلي (`Restore Verification`)، وخطة التراجع (`Rollback`) | `NOT VERIFIED` | `server.ts` (`/api/production/backups/verify-restore`, `/api/production/rollback`), `.data/backups/` |
| 11 | **القسم 15:** مراقبة الأداء والموارد وقاعدة البيانات الحية (`GET /api/monitoring/metrics`) | `NOT VERIFIED` | `server.ts`, `src/components/common/LiveOperationsAndOrdersModal.tsx` |
| 12 | **القسم 16–19:** بوابات الإطلاق الـ 23 (`23/23 VERIFIED`)، حزمة الإطلاق الكاملة المضغوطة (`ZIP`)، والتقرير النهائي الشامل | `NOT VERIFIED` | `public/releases/mantiqatix-production-release-v19.zip`, `MANTIQATIX_MASTER_FINAL_REPORT.md` |

- `SOURCE CHANGE / CI PENDING`: تعطيل واجهتي قراءة وكتابة الإشعارات القديمة لأنهما لا تفرضان هوية أو نطاق جمهور موثوق؛ لا تُعاد الخدمة إلا عبر قناة إشعارات مصادق عليها مع تصفية حسب الدور/النشاط واختبارات صلاحيات.


## إصلاح نشر GitHub Pages — 2026-12-02
- `IMPLEMENTED`: ضبط Vite على `/mantiqatiX/` فقط عند البناء مع `GITHUB_PAGES=true`، مع إبقاء مسار الجذر `/` في التطوير وVercel.
- `IMPLEMENTED`: إضافة `.github/workflows/deploy-github-pages.yml` لبناء الواجهة الثابتة عبر `npm run verify:source` و`npm run lint` و`npm run build`، ثم نشر مجلد `dist` عند الدفع إلى `main`.
- `IMPLEMENTED`: تشغيل خطوة البناء نفسها عند فتح/تحديث Pull Request، مع تخطي النشر الفعلي في أحداث Pull Request.
- `PASS — CI #46833544488`: على رأس PR #18 / commit `51b7e2edcae3f3cdb6a8bcd22537dfa3a34a43c3` نجح `npm run verify:source` و`npm run lint` وبناء Vite بمسار Pages.
- `PASS — Pages deploy #46833692064`: بعد دمج PR #18، تم بناء `dist` ورفعه ثم نشره بنجاح على GitHub Pages من commit `d9de76c63acde9d3649f42cf6af089f1ead3ec62`. سجل النشر يعرض `Reported success` والرابط `https://mantiqatix.github.io/mantiqatiX/`.
- `NOT VERIFIED`: لم يتوفر تحقق متصفح مستقل من محتوى الصفحة على هاتف المستخدم؛ المطلوب إعادة تحميل الرابط والتحقق بصريًا بعد تحديث ذاكرة التخزين المؤقت.
- **حدود الاستضافة:** GitHub Pages تستضيف ملفات الواجهة الثابتة فقط؛ لا تشغّل Express `server.ts` أو واجهات `/api/*`. لا يعني إصلاح تحميل الصفحة اعتماد جاهزية وظائف الخادم أو تسجيل التاجر أو الإنتاج الكامل.
- **السلامة:** تم تحديث `main` فقط عبر دمج PR #18 الخاص بالنشر الثابت؛ ظل PR #17 منفصلًا ومفتوحًا دون دمج. لم يحدث أي تعديل على Supabase أو Vercel Production أو مفاتيح/بيانات الإنتاج.


## GitHub Pages PWA base-path hardening — 2026-12-02
- `IMPLEMENTED / NOT VERIFIED`: created branch `fix/pages-pwa-basepath-20261202` from `main` after PR #18 deployed the static frontend successfully.
- Changed the viewport to device width for mobile rendering.
- Made manifest, icon and Open Graph image references honor Vite's `%BASE_URL%` at build time.
- Registered the service worker under `import.meta.env.BASE_URL` and its matching scope.
- Updated service-worker cache, fallback, API exclusion and notification URLs to resolve relative to the registration scope; bumped the cache to v14.
- Changed manifest `id`, `start_url`, `scope` and icon paths to be relative so both repository subpath hosting and root hosting resolve correctly.
- `NOT VERIFIED`: exact-branch source-safety, TypeScript and Pages build must pass in PR CI; service-worker installation and browser rendering remain runtime checks.
- `main` and Supabase/Vercel Production remain unchanged.

## Public GitHub Pages data-safety gate — 2026-12-02
- `IMPLEMENTED / CI PENDING`: public GitHub Pages build is isolated from the local demo application. When Vite `BASE_URL` is `/mantiqatiX/`, the app renders a truthful public-directory readiness page instead of mounting the local AppContext.
- `IMPLEMENTED / CI PENDING`: public HTML metadata no longer claims that live catalog, checkout, subscription or payment flows are already available.
- `IMPLEMENTED / CI PENDING`: the Pages workflow runs `verify:pages-public` after the static build. It checks the project base path, requires the readiness gate in the generated bundle, and rejects known seed-business/subscriber identifiers in public JavaScript assets.
- Reason: current AppContext otherwise initializes public directory state from `INITIAL_BUSINESSES` / `INITIAL_PRODUCTS` and browser localStorage, while GitHub Pages deploys only a static Vite build and does not run the Express `server.ts` API.
- Vercel Preview remains the development surface and is not changed by this Pages-only gate.
- `NOT VERIFIED`: exact-head Pages CI must pass; inspect the produced artifact and then verify the deployed origin on mobile. No Supabase Production or Edge change is included.

### Public Pages verifier correction — 2026-12-02
- First PR CI run 46862900654 confirmed the readiness page rendered but found the known demo business identifiers still present in the public bundle. The runtime guard inside src/App.tsx was therefore insufficient; deployment was blocked.
- Corrected implementation: restore src/App.tsx unchanged and use a dedicated src/public-pages.tsx entry selected only by the GitHub Pages build's Vite HTML transform. Vercel/local Preview keeps src/main.tsx.
- The bundle verifier remains strict; it must pass without removing the known seed markers from the denylist.
- Status remains IMPLEMENTED / CI PENDING until the next exact-head checks pass.

### Final Pages entry details — 2026-12-02
- Dedicated public entry now registers the service worker using Vite BASE_URL and the same subpath scope. The post-build verifier additionally requires manifest.json and sw.js, checks manifest id/start_url/scope are relative, confirms the full demo entry was replaced, and validates the scope-relative v14 service worker is present.
- Local/Vercel Preview remains on the existing main entry. No change to Supabase or live data.

## Public GitHub Pages deployment verified — 2026-12-02
- PR #20 merged: https://github.com/MantiqatiX/mantiqatiX/pull/20
- Main merge commit: `78c4c99bdd71ff4e95df2d2ec8e75259c0f0d45f`.
- Main deployment run `46864088343` completed successfully: source safety, TypeScript, Vite build, public Pages bundle verifier, artifact upload and Pages deploy all passed.
- Public Pages now intentionally serves the separate Arabic readiness page instead of bundling the demo AppContext or local seed activities/products. This is a data-safety state, not the directory/catalog launch.
- Vercel/local Preview app remains on `src/main.tsx`; no Supabase Production/Auth/RLS/Storage/Edge/payments/customer records were changed by PR #20.
- Runtime browser and phone verification remain pending because the public Pages URL was not accessible to the remote inspection tool. Ask the user to verify the rendered readiness page on a phone; do not claim visual testing passed.
- Full release remains blocked pending approved public listing source/consent, real directory/catalog integration, and API/auth acceptance gates.


## Public directory canonical GitHub Pages origin — 2026-12-02
- `IMPLEMENTED / CI PENDING`: tracked the currently deployed Production `public-catalog-directory` Edge Function source (version 22) in this repository, including its four shared helper modules.
- Added `https://mantiqatix.github.io` as the canonical CORS origin while retaining the former GitHub Pages host as a compatibility alias.
- Changed default activity/product/cover image paths to `https://mantiqatix.github.io/mantiqatiX/` and the CORS fallback to the canonical host.
- Added a source verifier and CI path coverage for `supabase/**` changes.
- **NOT DEPLOYED:** this PR changes repository source only. The active Production Edge Function remains version 22 until a separately reviewed and explicitly authorized deployment; no Production database, Auth/RLS, keys, data, or deployed functions were changed.
- Note: current GitHub Pages intentionally serves the public readiness gate. The CORS update is required before the live public directory is activated on that host.

### Default public directory imagery — 2026-12-02
- `IMPLEMENTED / CI PENDING`: copied the 18 SVG placeholders referenced by the deployed directory function from `MantiqatiX/Manty/apps/catalog-frontend/public/legacy/` into this repository's `public/legacy/` tree.
- This removes the previous dependency on the old Manty/Pages hostname for default activity and catalog imagery. The image URLs now resolve under `https://mantiqatix.github.io/mantiqatiX/legacy/...`.
- Extended `verify:public-directory-paths` to fail CI if any of the 18 referenced SVG files are missing.
- No production Edge deployment was made; the tracked source is staged for review only.


## Clean Supabase integration refresh — 2026-12-02 (PR #25)
- Working branch: `integration/demo-supabase-current-main-v2-20261202`, based directly on `main` commit `0a122972e8dd905953a2fc99e8733d8f8a9862fb`.
- PR: https://github.com/MantiqatiX/mantiqatiX/pull/25
- The reviewed customer Auth/membership, public directory/storefront read, scoped private catalog read, isolated DEMO order flow and UI fail-closed changes were transplanted onto current `main` without replacing the latest Pages readiness entry, Pages deployment workflow, canonical public-directory source, SVG assets, path verifier or Deno check.
- Source Verification #188 at runtime/code head `80328414811c5f75d4bdcf6b80c9ff437aad4ccb`: PASS — source safety, 173/173 unit tests (6 suites), public-directory path/assets verification, Deno type-check for `public-catalog-directory`, `demo-order-create` and `demo-public-catalog`, TypeScript and Vite production build.
- GitHub Pages PR build #112 at the same head: PASS — source safety, case-normalization test, TypeScript, Pages build and public bundle fixture-exclusion verifier. Artifact upload and deployment were correctly skipped for a Pull Request.
- Build emits a non-blocking oversized JavaScript chunk warning (2.64 MB minified); track code-splitting/lazy-loading as a P1 performance task. This is not a failed build.
- DEMO listing/price publication remains blocked pending explicit owner consent; no test order was created. Merchant and platform-admin access remain disabled pending separate authorization contracts. Wallet, finance, order-status and other privileged writes remain fail-closed.
- No Supabase Production schema/data/Auth/RLS/Storage/Edge Function, Vercel Production deployment/alias, payment, wallet, settlement or customer/business financial records were changed.
- PR #25 remains Draft. Browser acceptance remains unverified because Vercel Preview SSO requires an authorized human session. Full Production remains `BLOCKED / NOT CERTIFIED`.


### Public directory server pagination — 2026-12-02 (PR #25)
- Replaced first-page-only DEMO directory loading with user-triggered keyset pagination through the signed `nextCursor` returned by the current `public-catalog-directory` Edge Function.
- The public adapter validates pagination metadata, builds a cursor-safe GET URL, sends only the public anon key, omits cookies, and requests the next page only after the visitor presses "عرض المزيد".
- AppContext stores the cursor/hasMore/loading state outside mutable local/admin data, prevents overlapping page requests, and merges pages by business/product id.
- DirectoryView retains the initial 20-row display and now fetches the next server page when the current page is exhausted. The same button can still reveal additional locally filtered rows without making duplicate network calls.
- Added tests for cursor parsing, incomplete cursor fail-closed behavior and URL encoding. Source Verification #194: 176/176 tests pass, source guard and directory asset/path verifier pass, all three Deno Edge checks pass, TypeScript passes and Vite build passes.
- Pages PR build #118: PASS for source guard, case redirect, TypeScript, Pages build and public bundle fixture exclusion; artifact upload/deploy skipped as expected for a PR.
- Exact code head: `60b4d60b82eab8cc79b7c596fea31ccb76ba30d0`. CI: https://github.com/MantiqatiX/mantiqatiX/actions/runs/46896043843 and https://github.com/MantiqatiX/mantiqatiX/actions/runs/46896044036.
- Actual server-side pagination integration is implemented; runtime page-two acceptance with live public records remains blocked until the DEMO owner publishes an approved listing. No owner publication, test order or Production change was made.


### Vercel isolated Preview deployment — PR #25 (2026-12-02)
- Created deployment `dpl_7dyboYJDawWqmaDwRCkr39hcXZS3` from branch `integration/demo-supabase-current-main-v2-20261202` and docs/runtime head `e1e6eb79c4bdd4ec416683ba577de4184878e9e9`.
- Vercel state: `READY`; URL: https://mnti-demo-fkw5511v1-islamnagy2022-6503.vercel.app
- Branch alias: https://mnti-demo-git-integration-demo-supaba-9961e2-islamnagy2022-6503.vercel.app
- Preview configuration was read without decrypting the anon key: general Preview uses the isolated DEMO Supabase URL and `VITE_MANTIQATIX_RUNTIME=demo`; no PR25-specific branch env override was present.
- The deployment logs confirm the correct GitHub branch and commit were cloned and built. Vercel SSO still blocks automated visual/browser acceptance; the user needs to open the preview in an authorized browser session for UI-level acceptance.
- This is a Preview deployment only; no Production target or alias was changed. Build completed with the known non-blocking 2.58 MB minified JS chunk warning.
