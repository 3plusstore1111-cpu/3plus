-- 3PLUS — قائمة العملاء المجمّعة + الرسائل الجماعية
-- الملف 0004: يُشغَّل بعد 0001 و0002 و0003 من SQL Editor في Supabase.
-- لا ينشئ جدولًا جديدًا ولا يكرّر البيانات: العرض (view) يجمّع العملاء
-- من جدول repairs مباشرة — الاسم والهاتف من الصيانات، وعدد الزيارات،
-- وإجمالي المدفوع (العربونات)، وآخر زيارة، وآخر جهاز.
-- التجميع برقم الهاتف (بعد توحيد شكله)؛ فإن لم يوجد رقم يُجمَّع بالاسم.
-- العرض security_invoker: يخضع لسياسات RLS على repairs، فكل محل
-- يرى عملاءه فقط، والمالك يرى الكل.

create or replace view public.shop_customers
with (security_invoker = true) as
with keyed as (
  select
    r.shop_id,
    coalesce(
      nullif(regexp_replace(r.customer_phone, '[\s\-()]', '', 'g'), ''),
      'noname:' || btrim(r.customer_name)
    ) as customer_key,
    btrim(r.customer_phone) as customer_phone,
    r.customer_name,
    r.deposit,
    r.created_at,
    r.device_type || ' ' || r.device_model as device_label
  from public.repairs r
),
agg as (
  select
    shop_id,
    customer_key,
    max(customer_phone) as customer_phone,
    count(*)::bigint as visits,
    coalesce(sum(deposit), 0) as total_paid,
    max(created_at) as last_visit
  from keyed
  group by shop_id, customer_key
),
latest as (
  select distinct on (shop_id, customer_key)
    shop_id,
    customer_key,
    customer_name,
    device_label as last_device
  from keyed
  order by shop_id, customer_key, created_at desc
)
select
  a.shop_id,
  a.customer_key,
  l.customer_name,
  a.customer_phone,
  a.visits,
  a.total_paid,
  a.last_visit,
  l.last_device
from agg a
join latest l
  on l.shop_id = a.shop_id
  and l.customer_key = a.customer_key;

comment on view public.shop_customers is
  'عملاء كل محل مجمّعين من الصيانات: الاسم والهاتف وعدد الزيارات وإجمالي المدفوع وآخر زيارة وآخر جهاز — لقسم العملاء والرسائل الجماعية عبر واتساب.';

grant select on public.shop_customers to authenticated;
