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
- `IMPLEMENTED / PASS — Vercel`: التحميل الكسول للمسارات والنوافذ الرئيسية والكتالوج والخريطة وتبويبات الأدمن؛ Preview من commit `7935ad680fa336717227a7e819759fc30c04c5ea` سجل entry بحجم 473.97 KB (132.51 KB gzip) ووحدة لوحة إدارة 118.79 KB (23.07 KB gzip)، دون تحذير حد 500 KB في سجل Vercel. `PASS — CI 46697512204`: 117/117 اختبارًا وفحص المصدر وTypeScript والبناء نجحت على نفس commit. لكن ناتج GitHub Actions ما زال يعرض entry 1,007.18 KB (262.01 KB gzip)، خلاف ناتج Vercel؛ يلزم توحيد Node/package-manager/environment بين CI وVercel وإعادة مقارنة build artifacts.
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


## تحسين تحميل الواجهة واستعادة الملفات — 2026-12-01
- `IMPLEMENTED / PASS`: PR #14 على الفرع `perf/lazy-route-loading-and-frontend-ci-20261201`؛ آخر commit متحقق منه `8fb8bb7e91e8f05a52cb94403d417249a142cab5`.
- `PASS — CI 46698686930`: Bun 1.4.4 + `bun install --frozen-lockfile`، فحص المصدر، 117/117 اختبارًا، TypeScript، وبناء Vite؛ كلها نجحت على نفس commit.
- `PASS — BUILD PARITY`: GitHub Actions وVercel يستخدمان Bun 1.4.4 وناتج الحزم متطابق: entry JS 473.97 KB / 132.51 KB gzip، `UnifiedEnterpriseDashboard` 118.79 KB / 23.07 KB gzip، `AppContext` 361.87 KB / 88.16 KB gzip. لم يعد هناك تحذير chunk أكبر من 500 KB.
- `IMPLEMENTED`: تحميل كسول للمسارات الثانوية ولوحة الإدارة والكتالوج وصفحات النشاط والخريطة عند قربها من نافذة العرض، والنوافذ الكبيرة عند أول استخدام وتبويبات الأدمن عند فتحها.
- `IMPLEMENTED`: حد أخطاء عام برسالة استرداد؛ وتصحيح Service Worker حتى لا يعيد HTML بدل ملف JavaScript/CSS مفقود؛ وتخزين الأصول بعنوانها الصحيح، وتقليل ملفات PWA المحملة مسبقًا.
- `IMPLEMENTED`: فصل helpers المتوافقة مع المتصفح عن محرك Node crypto، وتصحيح Vite config إلى `import.meta.dirname`.
- `PASS — Vercel Preview`: deployment `dpl_5yvkSDd3evmEnyytyWMq3mpTPG5s` من commit `8fb8bb7` صار READY. الرابط: https://mnti-demo-8okdzqnbl-islamnagy2022-6503.vercel.app
- `NOT VERIFIED`: المعاينة محمية بـVercel SSO، ولم يتم إكمال فحص بصري يدوي. يلزم اختبار الصفحة الرئيسية والدخول والكتالوج والسلة وطلب واتساب والخريطة ولوحة التاجر والأدمن على الهاتف والكمبيوتر.
- `TODO / P1`: إكمال الفحص البصري والتشغيلي عبر مستخدم مسجل في Vercel SSO؛ التحقق من تدفقات الدخول، وإضافة/تعديل عناصر الكتالوج، وإرسال طلب واتساب، والتنقل في الخريطة ولوحات الإدارة.
- **Production:** لا دمج للـPR أو نشر إنتاجي أو تغيير نطاق؛ لا تغييرات على Supabase أو Auth أو RLS أو Storage أو Edge Functions أو المدفوعات. حالة بوابة الإنتاج تبقى `BLOCKED / NOT CERTIFIED`.


## Vercel source and preview verification — 2026-12-02

- `PASS — GITHUB`: Branch `perf/lazy-route-loading-and-frontend-ci-20261201` exists in the primary repository. Latest observed Preview commit: `62d9e99b4f82821c3ac6f52e2229fc0dad89aada`.
- `PASS — CI`: GitHub Actions workflow run `46699030771` completed `success` for that exact commit.
- `PASS — VERCEL PREVIEW`: Existing project `mnti-demo` produced deployment `dpl_F3VTW6qSdxFCMjZto5UrLA7Xa39w` with state `READY` from the primary repository's work branch. No new Vercel project was created.
- `BLOCKED — ENVIRONMENT SCOPE`: The latest work branch has no branch-scoped Preview environment variables. The Vercel API rejected a Preview-only DEMO variable setup with `Branch ... not found in the connected Git repository`, even though GitHub branch lookup and the Vercel Preview deployment confirm the branch. No environment variables were changed.
- `NOT VERIFIED — RUNTIME`: `src/lib/supabaseClient.ts` requires `VITE_SUPABASE_ANON_KEY` to instantiate the browser client. Since no variables are scoped to this branch, the current Preview cannot yet be treated as a verified Supabase-connected test environment.
- `MIGRATION IN PROGRESS`: Vercel's linked-project context identifies the primary repository as `MantiqatiX/MantiqatiX`; the existing Production deployment is still from the legacy `islamnagy2022-eng/MantiqatiX` repository at commit `dc9bcf05658692f17a65e614d6cc27c883a1e78a`. The new-source Preview has not been promoted to Production.
- `KEEP DRAFT`: PR #14 remains open. Do not merge or promote until the Git connection/branch recognition is reconciled, DEMO-only Preview variables are confirmed, and manual guest/login/catalog/cart-WhatsApp/map/merchant-admin checks pass on mobile and desktop.
- **Safety:** Production aliases, domains, production environment variables, SSO protection, Supabase Production data/Auth/RLS/Storage/Edge Functions, payments and financial records were not changed.

**Next exact action:** In Vercel project `mnti-demo` → Settings → Git, verify/reconnect the primary repository `MantiqatiX/mantiqatiX` so Vercel recognizes the existing work branch; then create only branch-scoped Preview variables for the isolated DEMO Supabase project and redeploy the exact PR head.

## Vercel Preview environment recovery — 2026-12-02

- `PASS — SUPABASE DEMO`: Project `MantiqatiX-DEMO` (`lkijdgqanbqjudiducjt`) is `ACTIVE_HEALTHY`. Supabase returned the active legacy public `anon` key; its JWT payload was checked for `role=anon` and the exact DEMO project ref. No service-role key was used.
- `PASS — VERCEL ENV`: Added four Preview-only project environment variables: `VITE_BASE_PATH=/`, `VITE_SUPABASE_URL=https://lkijdgqanbqjudiducjt.supabase.co`, encrypted `VITE_SUPABASE_ANON_KEY` (public anon key), and `VITE_MANTIQATIX_RUNTIME=demo`. These variables target only Vercel `preview`; they have no `production` target. Because branch-specific creation was rejected by Vercel's Git branch resolver, these are project-wide Preview defaults, not branch-specific overrides. Existing branch-specific Preview variables remain intact.
- `PASS — VERCEL PREVIEW BUILD`: Created Preview deployment `dpl_A9xpB7J1dssWC52QQjGMkVPHdYs2` for `MantiqatiX/mantiqatiX`, branch `perf/lazy-route-loading-and-frontend-ci-20261201`, commit `e229f7d2a48a9d7d5cdda67d08f54023c9ee5f27`. Build reached `READY`; Vercel logs confirm 2,108 modules transformed, Bun 1.4.4, Vite build complete, entry chunk 473.97 KB (132.51 KB gzip), dashboard chunk 118.79 KB (23.07 KB gzip), and AppContext 361.87 KB (88.16 KB gzip).
- `NOT VERIFIED — BROWSER RUNTIME`: The deployment is still behind Vercel SSO. External page inspection returned inaccessible, so guest/login/catalog/cart/WhatsApp/map/merchant-admin workflows have not yet been visually or functionally certified in a browser.
- `KEEP DRAFT`: PR #14 remains open. Do not merge or promote this Preview to Production until authorized manual browser checks pass on mobile and desktop and the Production Supabase contracts/auth/RLS/backend release gates are independently verified.
- **Safety:** Environment-variable creation targeted Preview only. No Production environment variables, aliases, domains, SSO protection, Production Supabase database/schema/data/Auth/RLS/Storage/Edge Functions, payment, wallet or settlement data were changed.

**Next exact action:** Have a team-authorized browser session open the new Preview URL and complete guest home, login, business profile, public catalog, cart/WhatsApp order, governorate map, merchant dashboard and admin workflows on mobile and desktop. Keep Production unchanged pending those checks.

## Preview API/runtime architecture gap — 2026-12-02

- `PASS — SOURCE INVENTORY`: `src/context/AppContext.tsx` references multiple `/api/*` endpoints for login/logout, businesses, products/catalog, orders, subscribers, wallets, ads, contact/messages, subscriptions, bookings, campaigns, settings, and production state.
- `PASS — SOURCE INVENTORY`: root `server.ts` contains 136 Express route declarations, uses the local `.data/production-live-db.json`/seed-data runtime, starts itself via `startServer()`, and does not export a Vercel function handler.
- `PASS — DEPLOYMENT CONFIG INVENTORY`: the current branch has no root `vercel.json`, `api/index.ts`, `api/server.ts`, `api/[...path].ts`, or `api/[[...path]].ts` entrypoints.
- `PASS — VERCEL BUILD EVIDENCE`: the current Preview build runs `bun run build` → `vite build`, transforms 2,108 modules and emits `dist/*` assets. It does not show an Express server or API function deployment.
- `BLOCKED — API RUNTIME`: the browser UI references `/api/*` but the current Vercel Vite build does not deploy the root Express server as a handler. Therefore backend-dependent flows such as authenticated login, catalog writes and order state must be treated as unavailable/unverified in this Preview unless a separate API runtime is connected.
- `SAFETY BOUNDARY`: `server.ts` deliberately throws `R7_LOCAL_JSON_RUNTIME_NOT_APPROVED` under `NODE_ENV=production`. Do not expose or re-enable this local JSON/seed runtime as a Vercel Production backend. Rebuild supported routes on existing Supabase Edge Function/RPC/RLS contracts with verified Auth/membership and tenant/business/branch scoping.
- Created GitHub issue #15: https://github.com/MantiqatiX/mantiqatiX/issues/15 — P0 implementation plan and acceptance criteria for connecting Vercel Preview UI to approved Supabase runtime contracts.
- `NOT VERIFIED — BROWSER`: external page inspection could not reach the SSO-protected Preview. Vercel runtime log query returned no matching warning/error records; this is not evidence that browser flows passed.
- `FULL PRODUCTION=BLOCKED / NOT CERTIFIED`; PR #14 remains Draft. Production deployment, aliases, production environment, Production Supabase DB/Auth/RLS/Storage/Edge/payment/financial data remain unchanged.

**Next exact action:** implement the P0 plan in issue #15, starting with a read-only public catalog adapter over `public-catalog`, then Supabase Auth/membership and order-create/status. Add role/tenant negative tests before enabling any write operation in Preview.

## Supabase DEMO public-data readiness — 2026-12-02

- `PASS — EDGE CONTRACT INVENTORY`: DEMO project `lkijdgqanbqjudiducjt` has active `public-catalog` v3, `public-catalog-directory` v3, `catalog-admin` v2, `demo-catalog-write` v6, `demo-order-create` v4, and `demo-order-status-update` v4.
- `PASS — CORS SOURCE CHECK`: the public read functions share an origin helper that allows the current `mnti-demo-<deployment>-islamnagy2022-6503.vercel.app` hostname format. No CORS rule was edited.
- `PASS — DEMO ISOLATION`: read-only SQL confirms a single active tenant `MNTY-PLATFORM`, explicitly tagged `DEMO`, `payments_enabled=false`, `synthetic_data_only=true`, with one active Demo business and branch.
- `BLOCKED — PUBLIC CATALOG CONSENT`: that business has `catalog_public_enabled` unset/null, and its metadata does not mark it as an official platform showcase. `public-catalog-directory` only includes businesses with explicit catalog-public enablement or an official-showcase marker; therefore it excludes the current Demo business.
- `BLOCKED — DETAIL ENDPOINT`: `demo-public-catalog` explicitly returns `CATALOG_NOT_PUBLISHED` while `catalog_public_enabled !== true`. The Demo database contains one active catalog item and one active price, but these records are not public merely because they exist.
- `NOT VERIFIED`: no authenticated owner/admin publication action was taken and no browser catalog read was attempted. No user records or environment data were modified.
- Linked follow-up evidence to GitHub issue #15: https://github.com/MantiqatiX/mantiqatiX/issues/15.

**Next exact action:** an authorized Demo business owner/admin must review the synthetic activity, branch, privacy/contact consent and sample item, then explicitly publish the catalog using the approved Demo `catalog-admin` workflow. Only after that gate should the frontend public directory/catalog adapter be wired and tested. Do not bypass publication consent or alter Production.