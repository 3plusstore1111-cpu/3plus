# دليل النشر — 3PLUS (النسخة المستقلة)

دليل خطوة بخطوة لنشر 3PLUS على دومينك الخاص مع قاعدة بيانات Supabase.
لا تحتاج خبرة برمجية؛ اتبع الخطوات بالترتيب.

---

## 1. إنشاء مشروع Supabase

1. ادخل إلى [supabase.com](https://supabase.com) وسجّل دخولك (أو أنشئ حسابًا مجانيًا).
2. اضغط **New project** واختر اسمًا للمشروع (مثال: `3plus`) وكلمة سر قوية لقاعدة البيانات — احفظها في مكان آمن.
3. اختر أقرب منطقة جغرافية (Region) إليك، ثم اضغط **Create new project** وانتظر حتى يجهز (دقيقة تقريبًا).
4. من لوحة المشروع، افتح **Settings ← API** واحفظ:
   - **Project URL** → سيكون `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → سيكون `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role key** (اضغط Reveal لعرضه) → سيكون `SUPABASE_SERVICE_ROLE_KEY` — **سري، لا يظهر في المتصفح ولا يُشارك أبدًا**.

## 2. تشغيل ملفات Migrations (إنشاء الجداول)

1. في لوحة Supabase، افتح **SQL Editor** من القائمة اليسرى.
2. افتح ملف `supabase/migrations/0001_schema.sql` من المشروع، انسخ محتواه كاملًا، الصقه في محرر SQL، واضغط **Run**. يجب أن ترى رسالة نجاح.
3. كرر نفس الخطوة مع `0002_rls.sql` (سياسات الأمان)، ثم مع `0003_seed.sql` (بيانات تجريبية — اختياري، ويمكنك تخطيه إن أردت قاعدة نظيفة)، ثم مع `0004_customers_broadcast.sql` (قائمة العملاء والرسائل الجماعية).
4. **الترتيب مهم**: 0001 ثم 0002 ثم 0003 ثم 0004 — لا تعكسها.
5. للتأكد: افتح **Table Editor** — يجب أن ترى الجداول: `shops`, `profiles`, `repairs`, `transactions`, `cash_accounts`, `closings`, `inventory_items`, `tickets`, `subscriptions`, `activity_log`, `losses`, `repair_parts`, `app_settings`.

## 3. إعدادات المصادقة (Auth)

1. في لوحة Supabase، افتح **Authentication ← Providers** وتأكد أن **Email** مفعّل.
2. افتح **Authentication ← URL Configuration**:
   - **Site URL**: ضع رابط تطبيقك بعد النشر (مثال: `https://3plus.example.com`)، أو مؤقتًا رابط Vercel من الخطوة 4.
   - **Redirect URLs**: أضف نفس الرابط، وأضف أيضًا `https://3plus.example.com/**` (أو رابط Vercel المؤقت `https://<project>.vercel.app/**`).
   - احفظ التغييرات.
3. **استرجاع كلمة السر (اختياري لكنه موصى به):**
   - افتراضيًا يرسل Supabase رسائل الاسترجاع من بريده الخاص — يعمل لكنه قد يصل إلى البريد المزعج.
   - لإرسال موثوق من بريدك (Gmail): افتح **Authentication ← SMTP Settings**، فعّل **Enable custom SMTP**، وأدخل بيانات Gmail:
     - Host: `smtp.gmail.com` — Port: `587` — Username: بريدك — Password: **App Password** من Google (وليس كلمة سر Gmail العادية؛ تُنشأ من إعدادات حساب Google ← الأمان ← كلمات مرور التطبيقات).
     - Sender email: بريدك، وSender name: `3PLUS`.
   - بعدها رابط "نسيت كلمة السر" في التطبيق يرسل بريدًا حقيقيًا من بريدك.

## 4. استيراد المشروع في Vercel

1. ارفع كود المشروع إلى مستودع Git (GitHub أو GitLab أو Bitbucket).
2. ادخل إلى [vercel.com](https://vercel.com) وسجّل دخولك بنفس حساب Git.
3. اضغط **Add New ← Project**، واختر المستودع.
4. اترك إعدادات البناء الافتراضية (Framework: Next.js) كما هي، واضغط **Deploy**.
5. بعد نجاح النشر ستحصل على رابط مؤقت مثل `https://3plus-xxx.vercel.app` — جرّبه وارجع به إلى الخطوة 3 لتحديث Site URL و Redirect URLs إن لم تفعل.

## 5. متغيرات البيئة في Vercel

1. في مشروع Vercel، افتح **Settings ← Environment Variables**.
2. أضف المتغيرات التالية (القيم من الخطوة 1 ومن `.env.example` في المشروع):

   | المتغير | القيمة |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL من Supabase |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | مفتاح anon |
   | `SUPABASE_SERVICE_ROLE_KEY` | مفتاح service_role (سري) |
   | `DATABASE_URL` | رابط Postgres من Settings ← Database (اختياري) |
   | `CRON_SECRET` | سر عشوائي طويل تولّده بنفسك (مثال: سلسلة من 32 حرفًا) |
   | `NEXT_PUBLIC_APP_URL` | رابط تطبيقك النهائي (الدومين) |
   | `BACKUP_DIR` | `./backups` (للسكريبت المحلي فقط) |

3. بعد إضافة المتغيرات، أعد النشر: **Deployments ← ⋯ ← Redeploy**.

## 6. ربط الدومين الخاص (DNS)

1. في مشروع Vercel، افتح **Settings ← Domains** وأضف دومينك (مثال: `3plus.example.com`).
2. سيعرض Vercel سجلات DNS المطلوبة — أضفها عند مسجّل الدومين:
   - عادةً سجل **A** يشير إلى `76.76.21.21`، أو سجل **CNAME** يشير إلى `cname.vercel-dns.com` (اتبع ما يعرضه Vercel بالظبط).
3. انتظر انتشار DNS (قد يستغرق دقائق إلى ساعات)، ثم تأكد أن الدومين يفتح التطبيق.
4. ارجع إلى Supabase (الخطوة 3) وحدّث **Site URL** و **Redirect URLs** إلى الدومين النهائي، وحدّث `NEXT_PUBLIC_APP_URL` في Vercel وأعد النشر.

## 7. إنشاء أول حساب مالك (3PLUS Control)

1. افتح التطبيق على الدومين وسجّل حسابًا جديدًا بالإيميل وكلمة السر (أول مستخدم).
2. في Supabase افتح **SQL Editor** ونفّذ:

   ```sql
   update public.profiles
   set role = 'owner'
   where email = 'بريدك@example.com';
   ```

   (استبدل البريد ببريدك المسجّل.)
3. سجّل خروجك ودخولك من جديد — ستظهر لك لوحة **3PLUS Control**.
4. من اللوحة أنشئ المحلات وأضف لكل محل مستخدميه (صاحب محل / موظف) من إدارة المستخدمين والصلاحيات.
5. **ملاحظة:** أي مستخدم جديد يسجّل من التطبيق يُنشأ بدور `shop_owner` افتراضيًا؛ المالك يربطه بالمحل ويحدد صلاحياته من اللوحة.

## 8. تفعيل النسخ الاحتياطي الأسبوعي

اختر إحدى الطريقتين (الأولى أسهل):

### الطريقة أ — Vercel Cron (تلقائي)

1. تأكد أن `CRON_SECRET` مضبوط في متغيرات بيئة Vercel (الخطوة 5).
2. ملف `vercel.json` في المشروع يحتوي أصلًا على cron يستدعي `/api/cron/backup` كل أحد الساعة 02:00 فجرًا (`0 2 * * 0`).
3. بعد النشر، تأكد من ظهور الـ Cron في **Settings ← Crons** في Vercel.
4. للاختبار يدويًا: استدعِ الرابط مع الترويسة:

   ```bash
   curl -H "Authorization: Bearer <CRON_SECRET>" https://your-domain.com/api/cron/backup
   ```

   يجب أن يرجع ملخصًا بعدد المحلات المنسوخة.
5. **تنبيه:** مسار الـ cron يرجع ملخص النسخ فقط؛ لحفظ ملفات النسخ على قرص أو في تخزين خارجي، استخدم الطريقة ب أو فعّل التخزين من لوحة المالك لاحقًا.

### الطريقة ب — سكريبت على سيرفرك

1. على أي سيرفر/جهاز يعمل دائمًا، انسخ المشروع وأنشئ `.env` بالقيم من `.env.example` (يكفي `NEXT_PUBLIC_SUPABASE_URL` و `SUPABASE_SERVICE_ROLE_KEY` و `BACKUP_DIR`).
2. شغّل مرة للتجربة:

   ```bash
   bash scripts/backup.sh
   ```

   ستجد الملفات في `backups/YYYY-MM-DD/shop-<id>.json` مع `manifest.json`.
3. لجدولته أسبوعيًا (Linux cron):

   ```bash
   crontab -e
   # أضف السطر: كل أحد 02:00
   0 2 * * 0 cd /path/to/3plus-standalone && bash scripts/backup.sh >> backups/backup.log 2>&1
   ```

## 9. كيفية التصدير/الاستيراد لكل محل

- **تصدير محل (من التطبيق):** من إعدادات المحل أو من 3PLUS Control ← التحديثات والنسخ الاحتياطي، اختر المحل واضغط "تصدير" — يُنزَّل ملف `3plus-shop-<id>-<date>.json` فيه كل بيانات المحل (صيانات، حسابات، مخزون، تقفيل، تذاكر...).
- **تصدير من API:** `GET /api/export?shopId=<id>` (يلزم تسجيل دخول صاحب المحل أو المالك).
- **استيراد ملف:** `POST /api/import` بجسم JSON الملف (أو من واجهة الاستيراد في اللوحة) — الاستيراد **upsert**: الصفوف الموجودة تُحدَّث والجديدة تُضاف، ولا تُحذف بيانات.
- **استعادة من سكريبت:**

  ```bash
  node scripts/restore.mjs backups/2026-11-30/shop-<id>.json
  # أو إلى محل آخر:
  node scripts/restore.mjs backups/2026-11-30/shop-<id>.json --shop-id <id-آخر>
  ```

## 10. تثبيت PWA (التطبيق على الهاتف)

1. افتح التطبيق من متصفح الهاتف (Chrome على أندرويد أو Safari على آيفون).
2. من قائمة المتصفح اختر **"إضافة إلى الشاشة الرئيسية" / Add to Home Screen**.
3. سيظهر أيقونة 3PLUS على الشاشة ويفتح التطبيق بملء الشاشة مثل تطبيق أصلي، ويعمل على اللابتوب والهاتف بنفس الحساب.

## 11. حل المشاكل الشائعة

| المشكلة | الحل |
|---|---|
| صفحة بيضاء أو خطأ "متغيرات بيئة Supabase مفقودة" | تأكد من إضافة `NEXT_PUBLIC_SUPABASE_URL` و `NEXT_PUBLIC_SUPABASE_ANON_KEY` في Vercel، ثم **Redeploy**. |
| لا أستطيع تسجيل الدخول بعد إنشاء الحساب | تأكد من تشغيل `0002_rls.sql`؛ وأن صف `profiles` موجود للمستخدم (سجّل خروجًا ودخولًا مرة أخرى). |
| محل يرى بيانات محل آخر | مستحيل مع RLS إن كان `0002_rls.sql` يعمل؛ تأكد من تنفيذه كاملًا دون أخطاء، وأن `shop_id` في `profiles` صحيح لكل مستخدم. |
| "غير مصرّح" عند فتح 3PLUS Control | نفّذ SQL تعيين `role = 'owner'` من الخطوة 7، ثم سجّل خروجك ودخولك من جديد. |
| رسائل استرجاع كلمة السر لا تصل | فعّل SMTP المخصص من الخطوة 3 (Gmail App Password)، وتحقق من مجلد البريد المزعج. |
| الـ Cron لا يعمل | تأكد أن خطة Vercel تدعم Crons، وأن `CRON_SECRET` مضبوط، وأن مسار `/api/cron/backup` يرجع 200 عند اختباره بـ curl. |
| فشل النسخ الاحتياطي بالسكريبت | تأكد من `SUPABASE_SERVICE_ROLE_KEY` (وليس anon)، وأن الرابط صحيح، وأن مجلد `BACKUP_DIR` قابل للكتابة. |
| خطأ "المحل غير موجود" عند الاستيراد | الملف يخص محلًا غير موجود في القاعدة؛ أنشئ المحل أولًا من 3PLUS Control، أو استخدم `--shop-id` لاستعادة إلى محل موجود. |
| البيانات التجريبية ظهرت في الإنتاج | احذف المحل "محل النور التجريبي" من 3PLUS Control (الحذف المتتالي يمسح كل صفوفه). |

---

**ملاحظة أخيرة:** مفتاح `service_role` يتجاوز كل سياسات الأمان — احتفظ به في متغيرات بيئة السيرفر فقط، ولا تضعه أبدًا في كود الواجهة أو في مستودع Git.
