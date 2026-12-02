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


## Selective DEMO Supabase/Auth integration refreshed on current main — 2026-12-02
- `IMPLEMENTED / EXACT-HEAD CI PENDING`: transplanted the source and test changes from the stale PR #17 branch onto a clean branch based on current `main` (`d878c0f47ae6aa7610703591cc1dd124fb2b5c62`).
- Preserved the current GitHub Pages public entry, PWA scope, case-insensitive project-path handling, and public demo-data verifier. Merged the ESM-safe Vite alias and retained both `test` and `verify:pages-public` package scripts.
- Included DEMO-only Supabase URL/key pinning, public catalog read adapter, customer Auth/membership resolver, private catalog read adapter, strict business/branch projection, demo order/public-catalog Edge Function source, and focused unit tests.
- Merchant OWNER/MANAGER/STAFF and platform-admin login remain closed. The single synthetic DEMO listing remains unpublished until explicit owner consent and approved item visibility/pricing are set through the authorized workflow.
- No Production Supabase, customer records, payments, wallets, or financial settings were changed. The branch is a review candidate only; exact-head CI and authenticated browser acceptance are still required.

 
## Public DEMO checkout — 2026-12-02
- `IMPLEMENTED / EXACT-HEAD RECHECK PENDING`: the cart for a public read-only DEMO storefront now bypasses local `createLivePlatformOrder`, legacy `/api/orders`, local sales, wallet, and commission mutations. It calls only the authenticated `demo-order-create` Edge Function after requiring a customer session and valid branch-scoped request.
- Server confirmation and server-calculated total are required before the UI shows success. The client reuses an idempotency key for identical submissions and locks cart/checkout controls while the request is pending.
- Paymob is disabled for public DEMO storefronts; successful orders show a DEMO receipt and optional click-to-send WhatsApp handoff only. No electronic payment is collected.
- DEMO directory/current-storefront selection no longer falls back to local seed or stale browser business/product data.
- Merchant and platform-admin login UI remains closed; quick admin order-test path refuses public read-only DEMO storefronts.
- PR #21: `integration/demo-supabase-current-main-20261202`; PR #17 closed as superseded.
- Exact CI before the final guard/documentation refresh: 173/173 tests, source safety, TypeScript, Vite build, Pages build, Pages casing test, and public bundle verifier all passed. Re-run on latest head before merge.
- BLOCKED: DEMO business publication consent is unset and the sole active item is not explicitly available / price-visible. Do not mutate flags or create orders without an authorized owner publication action.
- BLOCKED: authorized browser validation (customer sign-in/reset, directory/storefront/cart/WhatsApp, desktop/mobile) and remaining P0 legacy API migration. No Production data/settings were changed.


## Retire false full-state Production persistence claims — 2026-12-02
- `IMPLEMENTED / EXACT-HEAD CI PENDING`: removed the retired `GET/POST /api/production-state` frontend hydration and persistence from `AppContext.tsx`; removed the browser `ADOPTED_BASELINE` full-snapshot save; disabled the automatic full-state autosave effect.
- `isOfficialLiveProduction` now returns false. `commitCurrentDataAsOfficialLive` fails closed with an explicit Arabic explanation until an approved Supabase production persistence contract is integrated. Reset now restores local preview seed defaults and no longer presents a browser snapshot as official data.
- Updated the enterprise dashboard to label data as preview/unapproved and show the blocked commit error; removed the unsupported five-phase full-state commit and security-scan calls.
- Disabled legacy role-derived JWT creation from the five-phase security panel. The prior handler posted caller-selected `userId` and `role` to a legacy token endpoint; it now displays `BLOCKED / NOT CERTIFIED` and no longer displays session tokens.
- Added source-safety assertions protecting these retirement boundaries. Earlier exact-head CI failed because the panel still contained a separate legacy security scan/token handler; that handler was then removed. CI must be rerun on the latest exact head before merge.
- No Production Supabase or Vercel Production resource, Auth/RLS/Storage/Edge Function, payment, wallet, settlement or customer/business data was changed.
- Remaining: 45 legacy method/path templates still referenced in the AppContext snapshot at PR #21 head (including business/catalog writes, generic orders, messages, ads, subscriptions, booking intake, financial and admin operations). See `docs/FRONTEND_API_MIGRATION_MATRIX_20261202.md` in PR #23.


## Retire legacy Production Phases panel operations — 2026-12-02
- IMPLEMENTED / EXACT-HEAD CI PASS: removed the phases panel GET /api/production/phases-status request (the current R7 route is HTTP 410) and the EventSource connection to /api/realtime/stream. The panel now explicitly displays that no verified phase report or realtime Supabase contract is connected.
- IMPLEMENTED / EXACT-HEAD CI PASS: removed legacy R7 media upload and WhatsApp Cloud dispatch calls. Image upload stays disabled pending an authenticated Supabase Storage upload contract. WhatsApp now opens a wa.me manual handoff only; the UI explicitly says the platform did not send or log delivery.
- IMPLEMENTED / EXACT-HEAD CI PASS: disabled legacy backup create/restore/import/download UI paths. No local JSON snapshot is represented as an official Production backup; attempts produce an explicit BLOCKED / NOT CERTIFIED state.
- Removed the unused local .data/production-live-db.json / 22-table REST explorer. The panel no longer shows false 15/15, 100%, live SSE, HMAC security, verified backup, or PWA-tested claims. PWA files may exist, but device installation/offline behavior is not yet tested.
- Added source-safety assertions preventing retired R7 calls and unverified completion claims from returning to the panel.
- Exact-head code validated: 32bef7046d9cfa8236d06c5ae26dcba64e072896. Source Verification #157: source safety PASS; 173/173 tests PASS; TypeScript PASS; Vite build PASS. GitHub Pages #73: source safety PASS; case-insensitive path test PASS; TypeScript PASS; Pages build PASS; public bundle verifier PASS. Artifact upload/deploy skipped because this is a PR workflow.
- PR #21 stays Draft. Remaining merchant/admin/catalog/order/messaging/booking/telemetry/API migration and authorized browser acceptance remain open. No Production Supabase or Vercel Production resources, payment, wallet, settlement, or customer/business data were changed.


## Disable legacy non-DEMO client order and finance flow — 2026-12-02
- IMPLEMENTED / EXACT-HEAD CI PASS: the AppContext order handler keeps public DEMO checkout on the authenticated demo-order-create Edge Function, but non-DEMO order creation now fails closed with a clear message until the approved order-create contract is integrated.
- Removed the legacy browser-side createLivePlatformOrder call, POST /api/orders fire-and-forget request, client-side commission deduction, POST /api/wallets/transaction calls, and automatic sale-record creation from the shared checkout handler. This prevents local/optimistic order success and client-side financial ledger mutation.
- Order status still references the old PUT endpoint and remains a separate P0 migration item. The Wallet Management/Admin flows elsewhere are not fully migrated; keep their API calls blocked until they use verified Supabase identity/membership and audited server-side journal/ledger operations.
- Added source-safety assertions requiring DEMO Edge Function usage and preventing the legacy local order/wallet/sales side effects from returning to the customer order handler.
- Exact code head `8cccaca2671783344258b90e64cdbc8d21b737d0`: Source Verification #161 PASS (source safety, 173/173 tests, TypeScript, Vite build); GitHub Pages #77 PASS (source safety, path casing, TypeScript, Pages build, public bundle verifier). PR upload/deploy skipped; no live deployment.
- Fresh AppContext API inventory after this change: 58 fetch call sites / 42 distinct method+route templates. PR #23 matrix has been updated accordingly.
- PR #21 remains Draft. No Production Supabase/Vercel Production resources, payments, wallets, settlements or customer/business financial records were changed.


## Wallet, package-credit and ad-grant containment — 2026-12-02
- IMPLEMENTED / EXACT-HEAD CI PASS: AppContext.performWalletTransaction now returns a clear failure and does not update local wallet balances, transaction rows, credit usage, or call the legacy wallet API. The WalletModal removed the legacy browser Paymob-intention request and sample recipient, and labels displayed wallet amounts/history as local preview data rather than Production balances.
- IMPLEMENTED / EXACT-HEAD CI PASS: sector-package upgrade now fails closed; it no longer updates business package, wallet credit limit or local state without a single authenticated server-side transaction. Free admin ad grants also fail closed and no longer create an approved local ad if the journal/grant cannot be recorded.
- IMPLEMENTED / EXACT-HEAD CI PASS: AdminQuickActionModal's quick ad save no longer changes subscriber.walletBalance or marks a business verified/published locally; it states that the server-authorized ad+ledger transaction is unavailable.
- Added Source Safety assertions for wallet mutation, Paymob intention removal, sector package/credit-limit containment and ad grant/quick-ad behavior.
- Exact code head `37faf80adee20041f42f6172eec7004e698cf895` passed Source Verification #172 (source safety, 173/173 tests, TypeScript, Vite build) and GitHub Pages #91 (source safety, case-insensitive paths, TypeScript, Pages build, public bundle verifier). PR artifact/deploy steps were skipped; no website deployment occurred.
- Fresh AppContext API inventory: 55 `/api/*` fetch call sites / 41 unique method-path templates. `POST /api/orders` and `POST /api/wallets/transaction` are no longer referenced. PR #23 route matrix refreshed to this count.
- Remaining: implement secure Supabase order-create/status, wallet journal/ledger, platform-admin registry, merchant membership/write matrix, booking/message/notifications and other scoped API contracts. No Production Supabase or Vercel Production resources, payment, wallet, settlement or customer/business financial data were changed.


## Disable legacy client-side order status updates — 2026-12-02
- IMPLEMENTED / EXACT-HEAD CI PASS: AppContext.updateLiveOrderStatus now fails closed and no longer mutates liveOrders locally or calls the retired PUT /api/orders/:id/status endpoint.
- LiveOperationsAndOrdersModal no longer displays the old start-preparing, out-for-delivery or mark-delivered buttons. It shows an explicit notice that status changes remain unavailable until approved order-status-update enforces verified merchant membership, business/branch scope and allowed transitions.
- Added Source Safety assertions preventing local order status changes and legacy status API calls/buttons from returning.
- Exact code/test head `ebd7f79fa9b6ea792476ca2ecb7f94a2bed4038b` passed Source Verification #177 (Source Safety, 173/173 tests, TypeScript, Vite build) and GitHub Pages #99 (Source Safety, path casing, TypeScript, Pages build, public bundle verifier). PR artifact/deploy steps were skipped; no live site deployment occurred.
- AppContext inventory after status shutdown: 54 `/api/*` fetch call sites / 40 distinct method/path templates. The generic POST order, wallet transaction and order status API paths are no longer referenced.
- Status migration remains P0; no order status is claimed persisted until server confirmation. No Production resources, payments, wallets, settlements or customer/business records were changed.
