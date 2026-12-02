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


## Manty public directory reuse — 2026-12-02

- `PASS — IMPLEMENTED`: Reused Manty's public `public-catalog-directory` read pattern via `src/lib/publicCatalogClient.ts`, enabled only for the isolated DEMO runtime and only using the public Supabase anon client.
- `PASS — READ-ONLY ISOLATION`: public directory businesses/products live in separate AppContext collections; they are not stored in editable business/product arrays, not included in `/api/production-state` autosave, and not routed to old `/api/*` catalog-management calls.
- `PASS — PRIVACY/PRICE FILTERS`: public phone/WhatsApp/address/maps require both `public_contact_enabled` and `public_contact_consent_audit_verified`; products require ACTIVE, `catalog_public.is_available=true`, `show_price=true`, and a current branch/global price.
- `PASS — STOREFRONT GUARDS`: public read-only projections hide owner/admin, ad activation, wallet, booking/payment and sector-management controls. `?store=` links resolve after the public directory fetch by ID/slug/business code.
- `PASS — CI`: GitHub Actions run #56 (`46793578397`) completed successfully: source safety PASS; tests 128/128 PASS; TypeScript PASS; Vite production build PASS.
- `PASS — PREVIEW`: Vercel deployment `dpl_2LfCm1mvz8ZnoFehqjmocLk2YoeC` reached READY at `https://mnti-demo-dqxbl37pd-islamnagy2022-6503.vercel.app`; this is Preview on existing project `mnti-demo` only.
- `BLOCKED — DEMO PUBLICATION`: the single synthetic DEMO business still has `catalog_public_enabled` unset. No publication was done; the public directory correctly returns no activity until an authorized owner/platform administrator approves publication.
- `NOT VERIFIED — BROWSER`: Vercel SSO prevents this agent from performing authorized manual browser checks. Mobile/desktop directory → storefront → cart/WhatsApp tests remain to be completed by an authenticated team session.
- `NOT COMPLETE — FULL API`: this is a public read-only integration only. Auth, merchant/admin writes, product mutation, order status, booking, messages, notifications, telemetry and the other legacy `/api/*` routes remain under issue #15.
- `BUILD WARNINGS`: Vercel Preview is READY but still reports a browser `node:crypto` externalization warning and a 2.6 MB entry chunk (>500 KB). Keep PR #14's lazy-loading/build-splitting track open.
- **Safety:** no Production env vars, aliases/domains, Supabase Production DB/schema/data/Auth/RLS/Storage/Edge Functions, payments, wallets or financial data were modified. No Production deployment was promoted.

## Supabase Auth customer-session slice — 2026-12-02

- `PASS — CUSTOMER AUTH`: customer sign-in now uses `supabase.auth.signInWithPassword` in the isolated DEMO runtime. The app grants only the low-privilege `customer` UI role after reading the caller's own rows under the existing `memberships_select_self` RLS policy and resolving exactly one ACTIVE, unscoped `CUSTOMER` membership for the same Supabase user.
- `PASS — SESSION SAFETY`: the app starts as guest, does not restore or persist a client-selected role in localStorage, synchronizes its in-memory bearer header from the Supabase session, and signs out if the customer membership check fails or is ambiguous.
- `PASS — RECOVERY / REFRESH`: removed the old `/api/auth/recover` and `/api/auth/refresh` UI requests that could show success despite a failed request. Password reset, password update from a recovery session, session refresh and logout now call Supabase Auth directly and report the actual result.
- `BLOCKED — MERCHANT LOGIN`: OWNER/MANAGER/STAFF login remains closed. It must not open the local merchant dashboard until private business/catalog reads and every merchant write use the authenticated catalog Edge Function/RPC/RLS contracts and branch scope is applied. A tenant role is not enough to bypass that release gate.
- `BLOCKED — PLATFORM ADMIN`: admin login remains closed. It must be tied to the independent backend `mnty_can_platform_admin()` registry check; business OWNER/ADMIN membership and local passwords must never grant platform scope.
- `PASS — TESTS / CI`: GitHub Actions run #64 (`46795693649`) passed source-safety verification, 134/134 tests, TypeScript validation and Vite production build.
- `PASS — PREVIEW`: Vercel Preview deployment `dpl_7eBETnnYP4UJZSJuuDrgLbDTFUb1` is READY at `https://mnti-demo-o4cahpyqe-islamnagy2022-6503.vercel.app`, from commit `e034d4bea5a56d91c2607347008ccb8eea1de8a3`. The deployment target is Preview only.
- `NOT VERIFIED — BROWSER`: Vercel team SSO still blocks independent visual/functional browser checks. Auth redirect/email flow and the role-specific UX must be checked in an authorized browser before merge.
- `BUILD WARNINGS`: build still reports the existing browser `node:crypto` externalization warning and a ~2.68 MB JS entry chunk (>500 KB), as well as the Vite `__dirname` native-config warning. Keep the lazy-loading/build-splitting work tracked separately.
- **Safety:** no Supabase schema, Auth users, Auth settings, memberships, RLS policies, DB rows, Production environment variables, Production deployment or aliases were changed. The only database operation was read-only inspection of existing schemas, membership rows/counts, privileges and policies.
- `NOT VERIFIED — AUTH REDIRECT`: the exposed Supabase project connector does not expose the Auth URL-configuration allow-list. The app requests reset links to the current Preview origin, but actual email delivery and redirect acceptance must be confirmed from Supabase Auth settings and an authorized mailbox/browser; no Auth URL settings were changed.

## Customer membership fail-closed tightening — 2026-12-02

- Membership queries now filter `role='CUSTOMER'` and cap the result at two rows. Exactly one row is required; zero or two rows rejects customer access. This avoids treating a truncated 100-row response as proof of a unique membership.
- A failed `refreshSession()` now also resets the UI role to guest and returns navigation to the public directory.
- GitHub Actions run #67 (`46796145205`) on commit `8642bde95e44cb77af297fd3451b855ff28660e1`: source verification PASS; 134/134 tests PASS; TypeScript PASS; Vite build PASS.
- Vercel Preview `dpl_9Pf3m7vxH8PCP7qmvftjWEuhYzqj` is READY at `https://mnti-demo-qhpq7ul83-islamnagy2022-6503.vercel.app`; deployment target is Preview only.

## Authenticated private catalog read adapter — 2026-12-02

- PASS — EDGE READ ADAPTER: Added src/lib/catalogAdminRead.ts. In DEMO, a future authenticated subscriber session routes fetchBusinessCatalog through the existing catalog-admin Edge Function with action CATALOG_READ; it verifies a live Supabase session first and never sends this DEMO merchant read through legacy /api/catalog.
- PASS — SERVER AUTHORITY: The Edge Function remains authoritative for JWT verification, active membership, role, CATALOG module permissions, tenant/business scope, branch scope and subscription/freeze controls. The browser does not query private catalog tables directly and holds no service-role credential.
- PASS — CLIENT SCOPE RECHECK: The adapter verifies returned business/tenant identity, selected branch and each item row's tenant/business/branch before mapping products. Branch-specific prices take precedence over global prices; current price rows are associated with the already-scoped catalog item IDs. Options, tracked stock, shared business warehouses and branch stock are mapped into the storefront Product model.
- PASS — FAIL CLOSED: Missing session, missing tenant/business scope, Edge errors, malformed payloads, mismatched rows, and network exceptions return an empty failed result instead of falling back to the old /api/catalog route.
- PASS — CI: GitHub Actions run #75 (46797705389) passed source safety, 140/140 unit tests, TypeScript and Vite production build.
- PASS — PREVIEW: Vercel deployment dpl_1HG1jwQEmaSqEtk9f6sde6SHcA27 is READY at https://mnti-demo-ngbp8yplz-islamnagy2022-6503.vercel.app, from source commit 6bd5b9e060647e80f9787cf560c9d2ce679d479c. Deployment target is Preview only.
- NOT ENABLED — MERCHANT LOGIN: No owner/manager/staff login was enabled. The app's merchant session resolver and canonical private business projection are not yet connected to all dashboard reads and writes. A successful CATALOG_READ adapter alone is not sufficient to open the local merchant dashboard.
- NOT VERIFIED — LIVE AUTH BROWSER: Vercel team SSO still blocks the independent browser check with a real authorized merchant account. The edge function's real CATALOG_READ path and negative branch/business tests still need an authorized session test.
- Safety: No Supabase schema, data, Auth settings, membership rows, RLS policies, Edge Functions, Production environment variables, deployment aliases, payment, wallet or financial data were changed.

 
## Authenticated business projection — 2026-12-02

- PASS — BUSINESS PROJECTION: The DEMO `CATALOG_READ` adapter now maps the Edge Function's authenticated business profile, tenant/business identifiers, provider profile, `bizcatalog` and branch list into a dedicated typed projection. It deliberately does not fabricate unrelated billing, wallet or merchant-dashboard fields to create a full legacy `Business` object.
- PASS — BRANCH VALIDATION: The client rejects missing/mismatched tenant or business IDs, malformed business profiles, malformed/duplicate branch rows and a selected branch absent from the authorized branch list. A valid business with no active branch is represented as metadata-only `BRANCH_REQUIRED`, with no fabricated catalog branch or product rows.
- PASS — APP CONTEXT: `fetchBusinessCatalog` exposes the private business/provider/branch projection alongside products and catalog status for future authorized workspace wiring.
- PASS — CI: GitHub Actions run #80 (46800171347), source commit `060ea7d4890cf3d6beec41c4016d26293bb8100c`, passed source safety, 144/144 unit tests, TypeScript and Vite production build.
- NOT ENABLED — MERCHANT LOGIN: Owner/manager/staff authentication remains deliberately closed. This projection does not complete remaining merchant dashboard reads or writes and is not authorization to enable the workspace.
- NOT VERIFIED — LIVE AUTH BROWSER: Vercel team SSO still blocks an independent real-user browser test. Verify the business projection with an authorized merchant account before any release gate changes.
- SAFETY: No Supabase schema, rows, Auth settings, memberships, RLS, Edge Functions, Production environment variables, aliases, payments, wallets or financial data were changed by this source update.

- PASS — VERCEL PREVIEW: Deployment `dpl_62HtFa9FziKvXZ4RJDSRtwDuQG6B` reached READY at https://mnti-demo-kbuqazxij-islamnagy2022-6503.vercel.app from application source commit `060ea7d4890cf3d6beec41c4016d26293bb8100c`. Target is Preview only; no production alias/promotion was made.
- BUILD WARNINGS REMAIN: The Vercel build passes but retains the existing browser `node:crypto` externalization warning, ~2.63 MB entry bundle (>500 KB), and `vite.config.ts` `__dirname` native-loader warning. Keep these as a separate build-splitting/runtime-hardening workstream.

 
## Merchant membership scope resolver — 2026-12-02

- PASS — STRICT MEMBERSHIP RESOLUTION: Added `findActiveMerchantMembership` for the authenticated Supabase user. It recognizes only the catalog Edge Function's supported read roles and requires exactly one ACTIVE membership scoped to a concrete tenant and business. Branch scope is retained when present.
- PASS — FAIL CLOSED: Rejects wrong-user, inactive, customer/unsupported roles, missing tenant/business, tenant-wide unbound OWNER memberships, blank branch IDs, and multiple active business/branch memberships. It never chooses a workspace implicitly.
- NOT ENABLED — AUTH/UI: This helper is not wired to activate `authSession` or merchant dashboard access. Server-side `catalog-admin` authorization remains authoritative for every private request; platform-root access remains separate.
- PASS — CI: GitHub Actions run #85 (`46800544873`) on source commit `7b8e6d7ee952466f8429068f1fbd4ef2f4c88bd6`: source safety PASS, 150/150 tests PASS, TypeScript PASS, Vite production build PASS.
- NOT VERIFIED — USER SESSION: No real owner/manager/staff account was signed in or granted access. Vercel Preview deployment and authorized browser checks remain separate from these pure resolver tests.
- PASS — PREVIEW: Vercel deployment `dpl_2MMm4c97qELVjxUwLSuwT3j4Nn5e` is READY at https://mnti-demo-azwh8k8qh-islamnagy2022-6503.vercel.app from source commit `7b8e6d7ee952466f8429068f1fbd4ef2f4c88bd6`. Target is Preview only; no Production alias or promotion was made.

 
## Authenticated merchant scope isolation — 2026-12-02

- PASS — NO CROSS-BUSINESS FALLBACK: Added `resolveExactBusinessScope` and changed `AppContext.currentBusiness` so a subscriber session resolves only the exact business ID attached to that session. Missing or duplicate local matches return no business; the first local business is never substituted.
- PASS — ACCESSIBLE LIST: Existing `getAccessibleBusinessesForRole` already returns only the explicitly scoped business for subscribers and an empty list when the session lacks a business ID; the current-business lookup now follows the same fail-closed rule.
- PASS — TESTS / CI: GitHub Actions run #90 (`46800841477`) on source commit `51237b84acc9597af31962cc45a8c0d17dfee750`: source safety PASS, 155/155 tests PASS, TypeScript PASS, Vite production build PASS.
- PASS — VERCEL PREVIEW: Deployment `dpl_4QzM27W6SXnJaG7ab54LVRjMH5GF` reached READY at https://mnti-demo-cvehibutd-islamnagy2022-6503.vercel.app from the same source commit. Target remains Preview only.
- NOT ENABLED — MERCHANT LOGIN: This patch only hardens scope resolution if a subscriber session exists. It does not activate login or authorize any merchant dashboard route or write.
- BUILD WARNINGS: Existing `node:crypto` browser externalization, ~2.63 MB entry JS bundle (>500 KB), and Vite `__dirname` native-config warnings remain.
- SAFETY: No Supabase schema, database rows, Auth settings, memberships, RLS, Edge Functions, Production settings/aliases, payments or wallet records were changed.

 
## Browser build warning cleanup — 2026-12-02

- PASS — NODE CRYPTO REMOVED FROM CLIENT BUNDLE: Replaced the two synchronous SHA-256 calls in `masterProductionDirectiveEngine.ts` with the local browser-compatible `sha256Hex` implementation. The digest remains SHA-256 and the existing synchronous function contracts are preserved.
- PASS — KNOWN-VECTOR TESTS: Added five checks: empty input, `abc`, Arabic UTF-8, multi-block input and the standard quick-brown-fox vector. CI run #93 (`46801199640`) passed 160/160 tests, source safety, TypeScript and Vite build.
- PASS — VITE CONFIG: Replaced `__dirname` in the native ESM Vite config with `import.meta.dirname`. Added `vite.config.ts` to the source-verification workflow path filters so config changes trigger CI. Run #95 (`46801444073`) passed the same 160/160 tests, source safety, TypeScript and Vite build.
- PASS — CURRENT PREVIEW: Vercel deployment `dpl_HjpZVTjvC1mx1CFMgeP8fEoMGNZx` reached READY at https://mnti-demo-ogzeqk0rw-islamnagy2022-6503.vercel.app from source commit `13b9d3f6d9365bc7dd73005a78b2ae833edb0267`. Its build log no longer contains the browser `node:crypto` externalization warning or Vite `__dirname` warning.
- REMAINING BUILD WARNING: The main minified JavaScript output is about 2.63 MB (>500 KB). Keep dynamic route/component splitting in the separate performance track; this update did not suppress the warning or misreport it as fixed.
- SAFETY: No Supabase schema/data/Auth/RLS, payments, wallet, production aliases or production deployment was changed.

 
## DEMO order and public purchase-catalog guards — 2026-12-02

- PASS — CUSTOMER MEMBERSHIP GATE: `demo-order-create` now requires exactly one ACTIVE `CUSTOMER` membership for the authenticated Supabase user in tenant `MNTY-PLATFORM`, with no business or branch assignment. The query is user/tenant/role/status filtered and capped at two rows; ambiguous or mismatched membership returns 403.
- PASS — PUBLICATION CONSENT GATE: DEMO order creation now rejects businesses unless `settings.catalog_public_enabled === true`. Knowing a synthetic business or item ID no longer bypasses the publication switch.
- PASS — ITEM VISIBILITY GATE: Order creation requires an ACTIVE synthetic DEMO catalog item in the exact requested tenant/business/branch and explicit `catalog_public.is_available=true` and `show_price=true`. The database order trigger continues to reserve `demo_stock` atomically under row locks.
- PASS — PUBLIC READ FILTER: `demo-public-catalog` now returns only explicitly available + price-visible synthetic items with a current active branch/global price; missing/expired/future prices are omitted rather than returned as null prices.
- PASS — SOURCE OF TRUTH: Previously live Edge Function source, which was not version-controlled in this repository, is now committed under `supabase/functions/demo-order-create/` and `supabase/functions/demo-public-catalog/`; helper contracts are unit-tested and included in CI. Workflow path filter now runs when `supabase/**` changes.
- PASS — LIVE DEMO DEPLOYMENT: DEMO project `lkijdgqanbqjudiducjt` has `demo-order-create` version 5 ACTIVE with `verify_jwt=true`, and `demo-public-catalog` version 5 ACTIVE with `verify_jwt=false` (public read only). Both deployed successfully from the tracked source. No Production Supabase project was changed.
- PASS — CI: GitHub Actions run #103 (`46802913786`) on source commit `c67ffe506f62366afb206a78450cb71d2af7686b` passed source safety, 167/167 unit tests, TypeScript and Vite production build.
- CURRENT DATA BLOCK: The active DEMO business still has `catalog_public_enabled` unset, and its item has `catalog_public.is_available` and `show_price` unset. No publication or public-contact consent was granted. Customer orders remain deliberately unavailable until an authorized owner explicitly publishes the catalog and marks eligible items available/priced.
- NOT LIVE-TRANSACTION-TESTED: No real order was inserted and no stock was consumed during this update. Endpoint metadata and active Edge versions were verified; a live authenticated order test must wait for authorized catalog publication and a test customer session.
- SAFETY: No database rows, schema, RLS policies, membership rows, Auth users/settings, payments, wallets or Production settings were changed. Only DEMO Edge Function source versions were updated; existing order RPC/stock-trigger contracts were read-only inspected.
