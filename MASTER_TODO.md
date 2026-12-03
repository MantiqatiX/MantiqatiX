## Current verified execution snapshot — 2026-12-03 23:22 EET

This checkpoint supersedes the earlier API-v19 and pre-registry-migration snapshots below. Evidence was collected read-only from GitHub and the live Production Supabase project.

- **Repository:** `MantiqatiX/mantiqatiX`, default branch `main`, observed head `098305ef18411ec92a686d191009f231dbec137e`.
- **PR chain:** #73, #74, #75, #76, #97, and #98 are merged. PR #76's order-creation guard requires an active customer membership or matching operational tenant/business/branch membership and independently verifies the requested active branch.
- **Production Supabase:** project `moyhiluyhjsujhwlyeuu`, status `ACTIVE_HEALTHY`. Live migration history contains `20261203195838_platform_admin_registry_boolean_guard` and `20261203195847_platform_admin_helper_registry_only`.
- **Platform-root helper:** live `mnty_can_platform_admin()` delegates only to `mnty_is_registered_platform_admin()`; both use an empty `search_path`. Live ACL read-back: `anon` cannot execute; `authenticated` can.
- **Production API:** Edge Function `api` is ACTIVE **v20**, `verify_jwt=false`; the handler independently requires and validates a Bearer token with Supabase Auth. The deployed `index.ts` and `authorization.mjs` were compared with `main` and match exactly (same full text and length). This supersedes the earlier v19 statements.
- **Remaining SECURITY DEFINER hardening:** four global operations still call the registry-backed helper, but their function configs retain non-empty search paths: `admin_create_global_ad` and `fulfill_digital_page_publish` use `public, pg_temp`; `review_mantigo_captain_application` and `set_mantigo_financial_config_backend` use `public`. Their current ACL read-back denies `anon` and allows `authenticated`. Prepare a reviewed forward migration to set safe function search paths and test both registered-root success and tenant-admin denial; do not change Production without an approved release window.
- **AI Studio assistant:** Edge Function `ai-studio-assist` is ACTIVE v1 with `verify_jwt=true`. Its deployed `request.mjs` matches `main`, but deployed `index.ts` and `_shared/platform-root.mjs` do **not** match current `main`: Production still uses a membership-shape check, while `main` expects the strict registry-RPC result. Keep the frontend feature disabled until the strict-registry candidate is deployed and authenticated Gemini smoke tests pass.
- **Release boundary:** this checkpoint performed read-only inspections only. No Production SQL, migration, Auth/RLS/GRANT setting, Edge Function, secret, order, payment, wallet, or customer/business record was changed.

### Next execution order

1. **P0:** prepare and test a forward migration to harden the four SECURITY DEFINER caller search paths; include PostgreSQL 17 positive/negative authorization tests and exact-head CI.
2. **P0 / approval-gated:** review the migration and apply it to Production only in an approved release window; read back exact function definitions, ownership, search paths, ACLs, and caller behavior.
3. **P0 / approval-gated:** deploy the strict-registry `ai-studio-assist` source candidate with `verify_jwt=true`; compare every deployed file against `main` and run authenticated Gemini smoke tests.
4. **P1:** retain the API v20 source/deployment parity check and expand route-level authorization tests across every business/branch operation.
5. **P1/P2:** replace seed/localStorage-backed production business/order/catalog state with Supabase-authoritative reads and writes; keep localStorage for UI preferences and bounded drafts.
6. **P4–P6:** connect remaining Super Admin and financial workflows to verified backend contracts, then complete desktop/mobile E2E, accessibility, performance, backup/restore, disaster recovery, and final release acceptance.

---

### Historical baseline and implementation ledger

The following older sections are retained as project history. Their earlier API-v19, pre-migration, and pre-registry statements are superseded by the verified snapshot above.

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
