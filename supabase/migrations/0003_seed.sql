-- 3PLUS — بيانات تجريبية (للتجربة فقط)
-- الملف 0003: يُشغَّل بعد 0001 و0002 من SQL Editor في Supabase.
-- آمن لإعادة التشغيل: كل الإدخالات تستخدم ON CONFLICT DO NOTHING
-- ومعرّفات UUID ثابتة، فلا تتكرر البيانات.
-- لحذف البيانات التجريبية لاحقًا: احذف المحل التجريبي من 3PLUS Control
-- (الحذف المتتالي CASCADE يمسح كل صفوفه).

-- محل تجريبي
insert into public.shops (id, name, phone, address, owner_email, is_active,
  features, colors, template, receipt_name, support_phone, support_whatsapp,
  workday_start, closing_time, subscription_end_date, subscription_status)
values (
  '11111111-1111-1111-1111-111111111111',
  'محل النور التجريبي',
  '01000000001',
  'شارع الجمهورية، القاهرة',
  'demo@3plus.example',
  true,
  '{"receipts": true, "inventory": true, "qr_tracking": true, "auto_whatsapp": false, "advanced_reports": true, "staff": true, "export": true}'::jsonb,
  '{"primary": "#f3c545"}'::jsonb,
  'big-cards',
  'محل النور لصيانة الهواتف',
  '01000000000',
  '01000000000',
  '10:00',
  '22:00',
  current_date + interval '1 year',
  'active'
)
on conflict (id) do nothing;

-- حساب نقدية افتراضي (الدرج)
insert into public.cash_accounts (id, shop_id, name, opening_balance, is_default)
values (
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'الدرج الرئيسي',
  500,
  true
)
on conflict (id) do nothing;

-- 3 قطع مخزون
insert into public.inventory_items (id, shop_id, name, code, cost_price, sale_price, quantity, low_stock_threshold)
values
  ('33333333-3333-3333-3333-333333333331',
   '11111111-1111-1111-1111-111111111111',
   'شاشة سامسونج A54', 'SCR-A54', 1200, 1600, 5, 2),
  ('33333333-3333-3333-3333-333333333332',
   '11111111-1111-1111-1111-111111111111',
   'بطارية آيفون 11', 'BAT-IP11', 350, 550, 8, 2),
  ('33333333-3333-3333-3333-333333333333',
   '11111111-1111-1111-1111-111111111111',
   'سوكة شحن شاومي', 'CHG-XIA', 80, 150, 1, 2)
on conflict (id) do nothing;

-- صيانتان تجريبيتان
insert into public.repairs (id, shop_id, code, device_type, device_model,
  customer_name, customer_phone, contact_method, fault_description,
  device_condition, service_price, parts_cost, labour_cost, deposit,
  deposit_account_id, status, warranty_months)
values
  ('44444444-4444-4444-4444-444444444441',
   '11111111-1111-1111-1111-111111111111',
   'R-0001', 'سامسونج', 'Galaxy A54',
   'أحمد محمد', '01012345678', 'whatsapp',
   'الشاشة مكسورة ولا تعرض صورة', 'سليم ما عدا الشاشة',
   1600, 1200, 100, 500,
   '22222222-2222-2222-2222-222222222222',
   'in_progress', 3),
  ('44444444-4444-4444-4444-444444444442',
   '11111111-1111-1111-1111-111111111111',
   'R-0002', 'آيفون', 'iPhone 11',
   'سارة علي', '01087654321', 'whatsapp',
   'البطارية تنفد بسرعة', 'سليم',
   550, 350, 50, 550,
   '22222222-2222-2222-2222-222222222222',
   'ready', 6)
on conflict (shop_id, code) do nothing;

-- قطع مستخدمة في الصيانتين
insert into public.repair_parts (id, repair_id, inventory_item_id, name, cost, sale_price, qty)
values
  ('55555555-5555-5555-5555-555555555551',
   '44444444-4444-4444-4444-444444444441',
   '33333333-3333-3333-3333-333333333331',
   'شاشة سامسونج A54', 1200, 1600, 1),
  ('55555555-5555-5555-5555-555555555552',
   '44444444-4444-4444-4444-444444444442',
   '33333333-3333-3333-3333-333333333332',
   'بطارية آيفون 11', 350, 550, 1)
on conflict (id) do nothing;

-- حركتان ماليتان (عربونان)
insert into public.transactions (id, shop_id, cash_account_id, type, amount,
  description, repair_id)
values
  ('66666666-6666-6666-6666-666666666661',
   '11111111-1111-1111-1111-111111111111',
   '22222222-2222-2222-2222-222222222222',
   'income', 500, 'عربون صيانة R-0001',
   '44444444-4444-4444-4444-444444444441'),
  ('66666666-6666-6666-6666-666666666662',
   '11111111-1111-1111-1111-111111111111',
   '22222222-2222-2222-2222-222222222222',
   'income', 550, 'عربون صيانة R-0002',
   '44444444-4444-4444-4444-444444444442')
on conflict (id) do nothing;

-- اشتراك تجريبي سنة
insert into public.subscriptions (id, shop_id, plan, start_date, end_date, status, amount)
values (
  '77777777-7777-7777-7777-777777777777',
  '11111111-1111-1111-1111-111111111111',
  'yearly',
  current_date,
  current_date + interval '1 year',
  'active',
  0
)
on conflict (id) do nothing;

-- تذكرة دعم تجريبية واحدة
insert into public.tickets (id, shop_id, sender_name, type, message, status)
values (
  '88888888-8888-8888-8888-888888888888',
  '11111111-1111-1111-1111-111111111111',
  'أحمد محمد',
  'استفسار',
  'هل يمكن إضافة تنبيه واتساب عند جاهزية الجهاز؟',
  'open'
)
on conflict (id) do nothing;
