# MantiqaTix Enterprise Platform — Master Production TODO & Progress Ledger

## Latest verified checkpoint — 2026-12-03 (post-deployment)

> This block supersedes older point-in-time statements below where they conflict. Historical notes remain for traceability.

- `PASS — CURRENT MAIN`: application main is at `cb19cc0b17916c766556931eeb3bfd614251a95e`. PR #38 merged branch-scoped EGP price updates; PR #42 merged lazy loading for the owner portal and isolated Pages concurrency; PR #43 merged DEMO purchase-catalog contact-consent gating.
- `PASS — PAGES DEPLOY`: run `47001770061` deployed `cb19cc0` successfully to `https://mantiqatix.github.io/mantiqatiX/`. The canonical URL smoke returned HTTP 200; an unknown path returned HTTP 404 and the custom normalization handler was present.
- `PASS — PUBLIC DIRECTORY`: live smoke remains OPTIONS=200 / GET=200 with canonical CORS and `PUBLIC_DIRECTORY_READ_ONLY`: 10 approved businesses, 47 active/available public items, 12 explicitly public prices. No business currently passes both audited public-contact consent flags, so phone, WhatsApp, address and map contact fields remain hidden.
- `PASS — OWNER PORTAL PERFORMANCE`: build outputs show the public landing chunk at 266.58 kB (gzip about 82.5 kB) and a separate lazy owner portal chunk at 270.62 kB (gzip 68.84 kB). The former 535.07 kB single-chunk warning is resolved. The owner portal loads after explicit user action and remains mounted after first load to preserve its Auth session.
- `PASS — PR #43 CI`: source run `47001579333` and Pages PR build `47001579243` succeeded. Coverage includes both no-consent/partial-consent/full-consent cases, contact output source contract, Deno type-check of the DEMO public-catalog Edge Function, existing catalog/branch/price contracts, TypeScript and frontend build.
- `PASS — DEMO FUNCTION DEPLOY`: Supabase project `MantiqatiX-DEMO` (`lkijdgqanbqjudiducjt`) now runs `demo-public-catalog` v6 with `verify_jwt=false`, unchanged from its prior public-read mode. Post-deploy read-back exactly matches all three tracked files: `index.ts`, `guards.ts`, and `contact-visibility.mjs`. Only the DEMO project was changed; Production was not deployed or mutated.
- `DEMO DATA SAFETY`: read-only state check found one active DEMO business, zero published DEMO catalogs, zero contact opt-ins and zero verified contact audits. One active DEMO branch contains stored phone/address values; v6 returns those values only if `public_contact_enabled=true` and `public_contact_consent_audit_verified=true`. No database schema or row was modified. The Edge Function's direct HTTP POST was not invoked in this session; exact deployed source read-back and CI unit/contract tests are the verification evidence.
- `BLOCKED — P0 ISSUE #15 / VERCEL PREVIEW`: PR #25 remains Draft and is 55 commits ahead / 19 behind current main. The latest READY Preview deployment for that branch still uses older commit `e1e6eb79c4bdd4ec416683ba577de4184878e9e9`, not PR #25's current head `2b6b0998988d1dba774096ebb8c9bceb8456d6f5`. It builds one 2,580.92 kB minified JavaScript chunk (gzip 629.97 kB). The preview is SSO-protected and has no authorized human browser acceptance. READY is not acceptance.
- `SUPABASE ADVISORS`: no CRITICAL findings were returned for either Production or DEMO at this check. Warning-level findings remain (including SECURITY DEFINER execute grants, RLS initplan/permissive-policy performance findings, and Production anonymous-access policy findings); they need individual review against actual function bodies, grants and intended public usage. Do not mass-revoke these permissions.
- `BLOCKED — REPOSITORY GUARDRAILS`: GitHub still reports `main.protected=false`. The available GitHub connection cannot create repository rulesets/branch protection; set reviewed-PR and required-check protections in repository settings.
- `NOT VERIFIED`: authorized browser acceptance for customer OTP, owner OTP, branch switching, item/profile/price edits and manual WhatsApp handoff remains outstanding.
- **Full Production:** `BLOCKED / NOT CERTIFIED`. The deployed read-only directory and DEMO purchase-catalog fix do not certify Production orders, merchant/admin privileged operations, payments, wallet, finance, backup/restore, disaster recovery or all RLS/RPC contracts.

### Next execution sequence
1. Reconcile PR #25 on a new branch from current `main`; preserve newer public Pages, owner portal, price editor and DEMO privacy work. Resolve each conflict by contract, not wholesale overwrite.
2. Run the full source/unit/Deno/TypeScript/build matrix on that exact commit, then confirm the Vercel Preview deployment uses the same SHA.
3. Obtain authorized human browser acceptance for customer OTP, owner OTP, directory/catalog reads, branch switch, item/profile/price edits, and manual WhatsApp handoff.
4. Review each Supabase warning individually; do not change grants or RLS policies solely to reduce advisor counts.
5. Enable main-branch ruleset protection and keep financial, payment, order and privileged admin flows blocked until their server-side contracts and negative authorization tests are verified.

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
- Set `https://mantiqatix.github.io` as the canonical CORS origin and removed the retired pre-migration host from the tracked allowlist.
- Changed default activity/product/cover image paths to `https://mantiqatix.github.io/mantiqatiX/` and the CORS fallback to the canonical host.
- Added a source verifier and CI path coverage for `supabase/**` changes.
- **NOT DEPLOYED:** this PR changes repository source only. The active Production Edge Function remains version 22 until a separately reviewed and explicitly authorized deployment; no Production database, Auth/RLS, keys, data, or deployed functions were changed.
- Note: current GitHub Pages intentionally serves the public readiness gate. The CORS update is required before the live public directory is activated on that host.

### Default public directory imagery — 2026-12-02
- `IMPLEMENTED / CI PENDING`: copied the 18 SVG placeholders referenced by the deployed directory function from `MantiqatiX/Manty/apps/catalog-frontend/public/legacy/` into this repository's `public/legacy/` tree.
- This removes the previous dependency on the old Manty/Pages hostname for default activity and catalog imagery. The image URLs now resolve under `https://mantiqatix.github.io/mantiqatiX/legacy/...`.
- Extended `verify:public-directory-paths` to fail CI if any of the 18 referenced SVG files are missing.
- No production Edge deployment was made; the tracked source is staged for review only.
 
## Public GitHub Pages directory integration — 2026-12-02
- `IMPLEMENTED / CI PENDING`: added an isolated public Pages directory client and landing page; it calls only the read-only Production `public-catalog-directory` Edge Function with the anon/publishable key.
- `IMPLEMENTED / CI PENDING`: the page is disabled by default. Pull-request builds always force `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED=false`; the live Pages build requires both `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED=true` and `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED=true` after the Production Edge release is separately reviewed.
- `IMPLEMENTED / CI PENDING`: added a pure response mapper and tests for active/public business filtering, platform showcase handling, explicit item availability, current/visible prices and audited public-contact consent.
- `IMPLEMENTED / CI PENDING`: the public page shows 20 activities initially, offers client-side “عرض المزيد” increments, and has search/category filters and public catalog details. It has no fallback to local seeds or DEMO.
- `IMPLEMENTED / CI PENDING`: Pages verifier now requires the read-only directory client and rejects demo fixtures plus privileged secret references in the public bundle. Deployment is restricted to `main`.
- `WAIT / NOT VERIFIED`: keep the launch variable false until the currently deployed Production Edge Function is confirmed to allow `https://mantiqatix.github.io` via CORS. The repository-tracked Edge Function source is not proof of deployment.
- **No Production mutation:** no Supabase database, Auth, RLS, Storage, Edge Function, Vercel Production, payment, wallet, settlement, customer or business record was changed.
- **Next exact action:** run the new PR CI; after review, deploy the updated public directory Edge Function only with separate owner authorization, verify GET/CORS from the canonical Pages origin, then enable the Pages flag and anon key.
- Full platform remains `BLOCKED / NOT CERTIFIED`; merchant/admin authorization, catalog writes, orders, payments and financial contracts remain separate P0 gates.

- `IMPLEMENTED / CI PENDING`: public Pages activation now requires both `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED=true` and the independent `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED=true`; either missing or false value keeps the public page on the readiness gate.
- `PASS — LIVE READ ONLY INSPECTION`: Production project `MANTIQATIX FINAL` is `ACTIVE_HEALTHY`; deployed `public-catalog-directory` is active at version 22 with `verify_jwt=false`.
- `BLOCKED`: live version 22 CORS allows only the former GitHub Pages host and resolves default images under the former project path. The tracked source in the repository has the canonical `https://mantiqatix.github.io` origin and lowercase `/mantiqatiX/` image base, but is not deployed. Do not set either activation variable until the separately authorized Edge Function release and canonical-origin smoke test pass.
- `IMPLEMENTED`: public client sends the publishable/anon key only as `apikey`; it does not misuse it as an `Authorization: Bearer` user JWT.

- `PASS — READ-ONLY CONTENT INVENTORY (2026-12-02)`: Production aggregate query found 1 active non-test tenant, 10 active public-directory businesses with active provider profiles, and 10 with active branches. Of these, all 10 have owner publication enabled. Selected-branch scoping returned 47 active/available items and 12 current visible-price items across 1 business. **Zero** businesses currently satisfy both audited public-contact consent flags, so the public page must not show phone/WhatsApp/address/map links for any business yet. Counts are a timestamped aggregate snapshot, not a publication approval.

- `IMPLEMENTED / CI PENDING`: added `scripts/verify-pages-workflow-safety.mjs` to ensure the publishable key and launch flags reach only non-PR builds on `main`; the anon key must remain empty in pull-request and non-main builds. Both Pages and source-verification workflows run this guard.
- `IMPLEMENTED`: corrected the workflow expression so `||`` cannot fall through to expose the production Actions secret in a pull-request build. No run for PR #27 has appeared in the GitHub Actions status query; no CI success is claimed.
- `IMPLEMENTED / CI PENDING`: added defensive HTTPS host checks for WhatsApp and Google Maps links, plus tests that verify malicious external hosts are discarded. Eight mapper/gate tests are present.

- `IMPLEMENTED / CI PENDING`: adjusted price mapping to match the actual Production Edge response, which intentionally emits only `catalog_item_id`, `branch_id`, `currency`, and `unit_price` after server-side visibility/effective-date filtering. The tests now use that exact sanitized shape and separately reject stale/inactive prices when metadata is present.
- `IMPLEMENTED / CI PENDING`: extended the Pages bundle verifier to require `apikey`-only public requests and the independent CORS verification gate.


## Public Pages directory hardening — 2026-12-02
- `IMPLEMENTED / DEPLOYED`: Supabase Production `public-catalog-directory` advanced to active v24. Server-side `sanitizePublicText` strips phone-like sequences, contact-labelled lines, emails and direct contact URLs from public activity/item descriptions and selected labels. This closes the observed bypass where profile/provider descriptions exposed phone numbers while dedicated public-contact consent fields were false.
- `PASS — ISOLATED UNIT TESTS`: 3 Node tests passed for local sanitizer behavior, including Egyptian mobile/Arabic-digit and spaced number cases, email/WhatsApp URL removal and short quantity/year retention.
- `NOT VERIFIED`: exact-head GitHub Actions, full Pages build, full test suite, Deno type-check and post-v24 live GET/CORS verification remain pending.
- `BLOCKED`: do not set `VITE_PUBLIC_DIRECTORY_CORS_VERIFIED` or `VITE_PUBLIC_DIRECTORY_LAUNCH_ENABLED` to true, do not mark PR #27 ready, and do not merge until the remaining release gates pass.

## Public directory hardening follow-up — 2026-12-02
- `PASS / DEPLOYED`: Production `public-catalog-directory` advanced from v24 to active v25. Expanded the text sanitizer to remove international phone numbers formatted with spaces, dots, parentheses or hyphens; the v25 source was read back from Supabase.
- `PASS — LOCAL REGRESSION`: three isolated Node tests pass against the v25 sanitizer source, including the previously missed international formatted-phone case. This is not a substitute for the full repository test suite.
- `PASS — SOURCE FIX`: corrected the privacy test module import path from `../supabase` to `../../supabase` (the test is in `src/lib`).
- `NOT VERIFIED`: GitHub Actions, complete 11-test suite, Deno type-check, TypeScript, full Pages build, and post-v25 browser-origin GET/CORS response still have no verification evidence.
- `BLOCKED`: both public directory activation variables remain false; PR #27 remains draft/unmerged.

- `PASS — LOCAL CORS LOGIC`: 3 isolated Node checks passed for the current response-header rules (canonical Pages origin, hostile-origin rejection, and preflight headers including `apikey`). This does not replace the post-v25 HTTP/CORS test from the real Pages origin.
- `PASS — STATIC WORKFLOW SAFETY`: ran the Pages secret/activation gate verifier against the current workflow contents; it confirmed only non-PR builds on `main` can receive the publishable key or enabled flags. This is source-level validation, not GitHub Actions CI.

## 2026-12-02 — Exact-head CI verification follow-up (20:00 UTC)
- `PASS — PR #27 HEAD`: commit `60c1612f10e9c1425b57fe9474bba715cad3d2b0` has successful GitHub Actions runs: source verification #203 (`46940244629`) and Pages workflow #127 (`46940244624`).
- `PASS — 11/11 directory tests`: all publication, consent, price, read-only response, CORS gate, host-validation and text-sanitizer tests passed.
- `PASS — source verification`: Pages release/secret guard, source-safety checks, public-directory path verification, Deno Edge Function type-check, TypeScript validation and production frontend build all completed successfully.
- `PASS — Pages PR build`: case-normalization checks (8 cases), TypeScript, static Pages build and public-bundle checks passed. PR build log confirms both launch flags were `false` and the anon key was empty; artifact upload and deploy were correctly skipped for the `pull_request` event.
- Supabase Production project remains `ACTIVE_HEALTHY`; `public-catalog-directory` is active at version 25 (`verify_jwt=false`). Read-back confirms the canonical CORS origin and `/mantiqatiX/` asset base in deployed source.
- Live origin GET/OPTIONS HTTP headers still have not been captured. The container could not resolve the Supabase hostname, and no invocation of this function appeared in `function_edge_logs` during 18:00–20:00 UTC on 2026-12-02.
- Keep both launch variables false and PR #27 unmerged until a browser-origin GET returns HTTP 200 with `accessMode: PUBLIC_DIRECTORY_READ_ONLY` and the exact canonical `Access-Control-Allow-Origin` header. The PR's CI status is now PASS; only the live/browser release gate remains for this directory work.


## 2026-12-03 — PR #25 reconciliation onto current main

- The DEMO/Supabase integration branch was synchronized with current main (f85b6f3227368534635499283562d4a83f6eea12) using a two-parent merge commit. The first parent preserves the reviewed integration work; the second parent records the latest main-only release work.
- Current main's GitHub Pages landing, lazy owner portal, branch-scoped EGP price editor, catalog-admin Edge Function, price version-lock migration, public contact-consent gate, and Pages concurrency isolation are retained in the synchronized branch.
- PR #25's customer Auth/membership, read-only public directory pagination, business/branch-scoped catalog reads, DEMO order client/Edge Function, runtime project pinning, and tests remain isolated on the integration branch. DEMO runtime continues to fail closed unless the explicit isolated DEMO URL and public key are configured; it must not fall back to Production.
- Source verification now runs the PR #25 unit suite, checks all frontend source changes, and Deno type-checks the public directory, catalog-admin, DEMO public catalog and DEMO order Edge Functions with automatic npm dependency resolution.
- The Vercel preview dpl_EHNycVLs4AGzQpdaauZxtKWrsAtZ was READY for the pre-sync PR #25 head 2b6b0998988d1dba774096ebb8c9bceb8456d6f5. It is not the synchronized merge commit; a new exact-head Preview build and exact-head CI are required before any acceptance claim.
- No Production Supabase schema/data/Auth/RLS/Storage/Edge Function, Vercel Production alias/deployment, payment, wallet, settlement or financial record was changed. The merge commit only updates the isolated integration branch.

Release gate: PR25_SYNC=SOURCE_MERGED; EXACT_HEAD_CI=PENDING; VERCEL_PREVIEW_EXACT_HEAD=PENDING; AUTHORIZED_BROWSER_ACCEPTANCE=PENDING; FULL_PRODUCTION=BLOCKED / NOT CERTIFIED.


## 2026-12-03 — DEMO catalog-admin activation and Vercel acceptance checkpoint

- Code head `d0f9440fe4a93209c6abbbdcb1cab702a56dcc76` passed source verification run `47003911034` and Pages PR build `47003910924`. The only later commits in this checkpoint are documentation updates.
- DEMO Supabase `catalog-admin` is now v3 with `verify_jwt=true`. Read-back exactly matches the branch's `index.ts`, `catalog-item-details.mjs`, `promotional-images.mjs`, and `mantiqatix-vercel-preview-origin.mjs`. Owner item-detail edits and branch-scoped EGP price writes are enabled in DEMO; the old temporary price-write block is removed.
- The strict Vercel preview-origin allowlist accepts only HTTPS stable DEMO hosts and this account's `mnti-demo-…-islamnagy2022-6503.vercel.app` hosts; tests reject HTTP, ports, credentials, hostile suffixes and other project/account hosts.
- DEMO `demo-order-create` v5 and `demo-public-catalog` v6 are byte-for-byte aligned with branch source. `orders` authenticated direct INSERT/UPDATE privileges are false; `create_order_backend` EXECUTE is service-role-only; server-side pricing is recalculated from current stored prices; idempotency has a unique index. No test order was created.
- READY Vercel Preview `dpl_6SHBYemtiKsega2jssJPDuamccSL` / `https://mnti-demo-bimhz5b7y-islamnagy2022-6503.vercel.app` is built from frontend commit `9e058ea57952248e4c43d8ed0bcebdbc758e65b9`. Later changes are Edge Function code/tests only; DEMO catalog-admin v3 is now live. Fresh exact-head deployment was blocked by Vercel daily deployment API quota (HTTP 402, retry after 24h); no billing or protection settings were changed.
- Vercel SSO remains enabled. Authorized human browser acceptance for customer/owner OTP, branch switching, item edits, price edits and manual WhatsApp handoff remains outstanding. PR #25 stays Draft and Full Production remains blocked/not certified.


## 2026-12-03 — Latest PR #25 code verification and runtime-routing fix

- Code commit `1a176ffdcb9a01970635dc1d2d25666ce270c4f5` passed source verification run `47004300877` and Pages PR build `47004301009`. Subsequent changes in this section are documentation-only.
- Fixed `catalogAdminClient.ts` to use `supabasePublicApiUrl` and `supabaseAnonKey` from the active runtime. The previous hard-coded Production URL/key prevented a DEMO-authenticated owner session from reaching the DEMO catalog-admin Edge Function. Production still resolves to its official URL/key; DEMO remains pinned and fails closed if its own configuration is absent.
- DEMO catalog-admin v3 remains active with `verify_jwt=true`, strict allowlisted Vercel preview origins, item-details updates and branch-scoped price writes. Its deployed files exactly match the integration source.
- Existing READY Vercel Preview dpl_6SHBYemtiKsega2jssJPDuamccSL was built from frontend commit `9e058ea57952248e4c43d8ed0bcebdbc758e65b9`, before the runtime-routing fix. It is not suitable for owner-edit acceptance. New deployment attempt for the updated head was blocked by Vercel daily API quota (HTTP 402; retry after 24 hours); no CLI fallback was available, and no billing/security setting was changed.
- Next gate: create a fresh Preview from the current code head after the deployment quota resets, then perform authorized browser acceptance of OTP, business/branch scope, item metadata edits, branch-scoped price edits, public directory/catalog reads and WhatsApp handoff. Keep PR #25 Draft until those tests pass.
- Full Production remains blocked/not certified; no Production database/schema/Auth/RLS/Edge/payment/wallet/financial mutation occurred.


## 2026-12-03 — Vercel Preview environment isolation verified

- Read Vercel project environment-variable metadata without decrypting any secret values. The project-level Preview target has `VITE_MANTIQATIX_RUNTIME=demo`, `VITE_SUPABASE_URL=https://lkijdgqanbqjudiducjt.supabase.co`, an encrypted `VITE_SUPABASE_ANON_KEY`, and `VITE_BASE_PATH=/`. These variables are Preview-only, not Production.
- No service-role key was retrieved or added to the frontend. The Preview app is intended to authenticate against the isolated DEMO project. The catalog-admin client runtime-routing fix is required so admin calls use that same Demo URL/key.


## 2026-12-03 — DEMO customer order history

- Added a customer-only order history section to `UserProfileModal` for the isolated DEMO runtime. It verifies the current Supabase Auth user with `auth.getUser()`, confirms the user matches the in-memory authenticated customer, and queries only `orders` for `tenant_id='MNTY-PLATFORM'` and `customer_id=auth.uid()`.
- Uses the existing customer SELECT RLS policies on `orders` and `order_status_history`; it does not use service-role credentials, add a database policy, mutate order data, or change Production.
- Displays the latest 30 orders with status, server-calculated total/currency, item count, created/updated timestamps, and up to 3 recent status events. It intentionally does not fetch customer phone, delivery address, order notes, or internal status reasons.
- Added a pure mapper and unit tests for malformed rows, quantity bounds, status history scoping, and data minimization. Added `scripts/verify-demo-customer-order-history.mjs` to CI to enforce verified identity, tenant/customer filters, RLS-backed reads, and no contact-data exposure.
- Exact-head commit `094833c994842851df7c1e4b298e9622e0aacdc3`: source verification run `47005698408` SUCCESS; GitHub Pages PR build run `47005698427` SUCCESS. Source run includes unit tests, the new customer-history security contract, Deno checks for four Edge Functions, TypeScript, and frontend build.
- The feature is DEMO-only; customer order history is not enabled for Production until Production customer Auth and order-read contracts are separately reviewed and tested. Full Production remains blocked/not certified.


## 2026-12-03 — DEMO customer cancellation and status-function source tracking

- Added an explicit customer cancellation action to the DEMO order-history panel. The UI offers it only for `PENDING` or `CREATED` orders and requires a confirmation prompt.
- Cancellation re-verifies the Supabase Auth user and invokes `demo-order-status-update` with only the order ID, DEMO tenant and `CANCELLED` status. The Edge Function verifies the bearer token, rejects anonymous users, validates the DEMO tenant, DEMO business/branch and synthetic-only/non-payment order metadata, then calls the backend-only `update_order_status_backend` RPC. The UI never directly updates `orders`.
- Retrieved the active DEMO `demo-order-status-update` v4 source and added the exact source to this repository. Read-back matched exactly; `verify_jwt=true`. The backend RPC is `SECURITY DEFINER` but EXECUTE is revoked from anon/authenticated and granted only to service_role. The RPC independently verifies actor UID for non-service callers, enforces business/branch membership and valid status transitions, preserves customer-only cancellation, and blocks cancelling a succeeded-payment order.
- Added a static security contract and Deno type-check for `demo-order-status-update` to source CI.
- Exact head `b22b8b4d6ce91fd672b549f6a24a8e5bc4340d2a`: source verification run `47006238174` SUCCESS; GitHub Pages PR build run `47006238098` SUCCESS. Unit tests, customer order history/cancellation security contract, all four prior Edge checks plus order-status-update Deno check, TypeScript and frontend build all passed.
- No test cancellation or order mutation was performed. Production remains untouched; DEMO customer cancellation remains available only for unstarted orders through the authenticated function.
