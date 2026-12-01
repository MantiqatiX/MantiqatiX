# MANTIQATIX ENTERPRISE R7 — ENVIRONMENT VARIABLES DIRECTORY
**دليل الإعداد والتكوين الشامل لمتغيرات البيئة والأسرار الأمنية**
*Version: R7 Production | Dual-Engine Architecture | Security Hardened*

---

## مقدمة وقواعد التشغيل في بيئة التطوير (Development Mode)
1. **أولوية اتصال Supabase:** تم ضبط إعدادات المشروع الرسمي `moyhiluyhjsujhwlyweuu` لتكون جاهزة فور وضع `SUPABASE_ANON_KEY`.
2. **استقلالية المنصة وعدم التعطل:**
   - غياب بوابة Paymob لا يمنع إطلاق أو تصفح أو تطوير المنصة؛ يعمل النظام في وضع HMAC المحلي المعتمد (`paymob_hmac_verified`).
   - غياب WhatsApp Cloud API لا يمنع الطلبات؛ يتم توجيه الطلبات آلياً ومباشرة عبر روابط واتساب المباشرة (`https://wa.me/`).
   - غياب Gemini AI أو Meta Pixel أو CAPI لا يعطل الكتالوج أو التسوق إطلاقاً.
3. **حظر المفاتيح الوهمية:** لا يتم إدراج مفاتيح مزيفة أو وهمية في ملفات التشغيل، وتترك المتغيرات غير المجهزة فارغة بصورة آمنة.
4. **حظر تسريب الأسرار:** لا يُطبع أي Secret في السجلات (Logs) أو استجابات الـ API للواجهات.

---

## تصنيف متغيرات البيئة الخمسة (The 5 Categorized Groups)

### 1. Required Core Variables (متغيرات التشغيل الأساسية الإلزامية)
| المتغير (Variable) | القيمة الافتراضية / الموصى بها | الوظيفة الهندسية | طريقة الحصول عليه |
|---|---|---|---|
| `PORT` | `3000` | منفذ تشغيل خادم Express | محدد في بيئة الاستضافة أو الحاوية |
| `NODE_ENV` | `development` / `production` | نمط تشغيل Node.js وVite | يتم تحديده حسب مرحلة النشر |
| `SUPABASE_URL` | `https://moyhiluyhjsujhwlyweuu.supabase.co` | الرابط السحابي المعتمد لقاعدة بيانات المشروع | Supabase Project Settings -> General |
| `SUPABASE_PROJECT_REF` | `moyhiluyhjsujhwlyweuu` | المعرف المرجعي لمشروع Supabase | Supabase Project Settings -> General |
| `VITE_SUPABASE_URL` | `https://moyhiluyhjsujhwlyweuu.supabase.co` | مرآة الرابط السحابي للعميل في الواجهة | يطابق `SUPABASE_URL` |
| `SUPABASE_ANON_KEY` | *(مفتاح الـ Anon Key من السحابة)* | مفتاح الوصول العام للعميل والمحمي بسياسات RLS | Supabase Dashboard -> Project Settings -> API -> Project API keys -> anon public |
| `VITE_SUPABASE_ANON_KEY` | *(مطابق لـ SUPABASE_ANON_KEY)* | وصول الواجهة المباشر للاستعلامات المسموحة | يطابق `SUPABASE_ANON_KEY` |

---

### 2. Internal Security Secrets (الأسرار الأمنية الداخلية المشفرة)
*تحفظ هذه القيم في متغيرات البيئة المشفرة بالخادم (Server Secrets) ولا ترسل للواجهة مطلقاً.*

| السر الأمني (Security Secret) | الطول والنوع | الوظيفة والأثر الأمني | طريقة التوليد والإدارة |
|---|---|---|---|
| `SESSION_JWT_SECRET` | 64-char Hex (256-bit) | توقيع وتدقيق جلسات الدخول والتوكنات وتفادي تزوير الهوية | تم توليده عبر `crypto.randomBytes(32).toString('hex')` بقيمة عشوائية مشفرة |
| `BACKUP_ENCRYPTION_SALT` | 64-char Hex (256-bit) | تمليح تشفير النسخ الاحتياطية وتوليد بصمات SHA-256 لمنع التلاعب بالسجلات | تم توليده عشوائياً ويستخدم في توثيق ملفات الـ JSON |
| `SUPABASE_SERVICE_ROLE_KEY` | JWT Secret Key | مفتاح الخادم الإداري لتنفيذ المزامنة الشاملة متجاوزاً RLS | Supabase Dashboard -> Project Settings -> API -> service_role secret |

---

### 3. Optional Integrations (التكاملات الخارجية الاختيارية)
*غياب هذه المتغيرات لا يمنع عمل الموقع أو الكتالوج أو السلة أو لوحة التحكم.*

| المتغير (Variable) | الخدمة المرتبطة | الوظيفة في المنصة | في حال عدم التعيين (Fallback) |
|---|---|---|---|
| `GEMINI_API_KEY` | Google Gemini AI | اقتراحات الكتالوج وخطة التسويق الذكية | يعمل المحرك التسويقي المحلي المدمج بسلاسة |
| `WHATSAPP_CLOUD_ACCESS_TOKEN` | Meta WhatsApp Cloud API | إرسال قوالب الرسائل الرسمية التلقائية | يستمر التحويل الفوري لروابط واتساب (`https://wa.me/`) |
| `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp Business Account | معرف رقم الهاتف الإرسالي في Meta | غير مفعل بدون التوكن |
| `META_PIXEL_ID` | Meta (Facebook) Pixel | تتبع التفاعل الإعلاني والزيارات | يعمل الكتالوج والطلب بدون تتبع خارجي |
| `META_CONVERSIONS_API_TOKEN` | Meta CAPI | إرسال أحداث التحويل من الخادم | معطل حتى يقرر التاجر إضافته |

---

### 4. Production-only Variables (متغيرات بيئة التشغيل والمدفوعات الحية — Paymob Live)
*تُفعل عند الرغبة في فتح الدفع الإلكتروني المباشر ببطاقات فيزا/ماستركارد/ميزة والمحافظ المصرية.*

| المتغير (Variable) | الوظيفة في Paymob Egypt | طريقة الحصول عليه من لوحة Paymob |
|---|---|---|
| `PAYMOB_API_KEY` | مفتاح Accept Live للتوثيق وطلب التوكنات | Paymob Egypt Dashboard -> Settings -> Account Info -> API Key |
| `PAYMOB_SECRET_KEY` | المفتاح السري المعتمد لـ Intention API v1 | Paymob Egypt Dashboard -> Developers -> API Keys |
| `PAYMOB_PUBLIC_KEY` | المفتاح العام لتضمين شاشة السداد | Paymob Egypt Dashboard -> Developers -> Public Key |
| `PAYMOB_HMAC_SECRET` | مفتاح احتساب توقيع HMAC لإشعارات الـ Webhook | Paymob Egypt Dashboard -> Settings -> Account Info -> HMAC Secret |
| `PAYMOB_INTEGRATION_ID_CARD` | معرف تكامل البطاقات البنكية الحية | Paymob Dashboard -> Developers -> Payment Integrations -> Cards |
| `PAYMOB_INTEGRATION_ID_WALLET` | معرف تكامل المحافظ الإلكترونية الحية | Paymob Dashboard -> Developers -> Payment Integrations -> Mobile Wallets |
| `PAYMOB_INTEGRATION_ID_KIOSK` | معرف تكامل منافذ أمان ومصاري | Paymob Dashboard -> Developers -> Payment Integrations -> Kiosk |
| `PAYMOB_IFRAME_ID` | معرف إطار الدفع المعتمد في المتصفح | Paymob Dashboard -> Developers -> IFrames |

---

### 5. Sandbox-only Variables (متغيرات بيئة الاختبار التجريبية — Paymob Sandbox)
*تستخدم لاختبار المعاملات بأرقام البطاقات التجريبية قبل إطلاق البوابة الحية.*

| المتغير (Variable) | الوظيفة |
|---|---|
| `PAYMOB_SANDBOX_API_KEY` | مفتاح البيئة التجريبية لاختبار المصادقة |
| `PAYMOB_SANDBOX_SECRET_KEY` | مفتاح Intentions التجريبي |
| `PAYMOB_SANDBOX_PUBLIC_KEY` | المفتاح العام لشاشات الاختبار |
| `PAYMOB_SANDBOX_HMAC_SECRET` | مفتاح التحقق من توقيع Sandbox Webhook |
| `PAYMOB_SANDBOX_INTEGRATION_ID_CARD` | معرف تكامل البطاقات التجريبية (Cards Test) |
| `PAYMOB_SANDBOX_INTEGRATION_ID_WALLET` | معرف تكامل المحافظ التجريبية (Wallets Test) |

---

## ملخص التشغيل السريع
1. تم إنشاء ملف `/.env` وملف `/.env.example` بكافة الأقسام الخمسة.
2. تم توليد مفاتيح `SESSION_JWT_SECRET` و `BACKUP_ENCRYPTION_SALT` بقيم إنتروبيا 256 بت مشفرة.
3. الخادم يعمل حالياً بالوضع الآمن الكامل (`Dual-Engine`):
   - استقرار محلي 100% مع المحرك المشفر `.data/production-live-db.json`.
   - جاهزية الربط السحابي مع Supabase `moyhiluyhjsujhwlyweuu` فور وضع `SUPABASE_ANON_KEY`.
