-- ============================================================
-- 0005_grants.sql — صلاحيات قاعدة البيانات لدور service_role
-- ============================================================
-- لماذا: كل عمليات السيرفر (الإعداد الأول /setup، التتبع، النسخ
-- الاحتياطي، إنشاء المستخدمين من الكنترول) تعمل بمفتاح service_role.
-- مفتاح service_role يتجاوز RLS، لكن Postgres ما زال يتطلب GRANT
-- على مستوى الجدول — بدونه يفشل الاستعلام بخطأ:
--   "permission denied for table profiles" (42501)
-- ملفات الـ migrations السابقة منحت الصلاحيات لدور authenticated
-- فقط، فهذا الملف يمنحها لـ service_role أيضًا.
-- آمن: service_role مفتاح سري لا يظهر في المتصفح أبدًا، ويُستخدم
-- فقط من كود السيرفر في Vercel.
-- ============================================================

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on public.shop_customers to service_role;
