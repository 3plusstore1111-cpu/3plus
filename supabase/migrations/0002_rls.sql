-- 3PLUS — سياسات أمان الصفوف (Row Level Security)
-- الملف 0002: يُشغَّل بعد 0001 من SQL Editor في Supabase.
--
-- القاعدة العامة:
--   • كل محل يرى ويعدّل صفوف محله فقط (shop_id = محل المستخدم الحالي).
--   • مالك النظام (role = 'owner') يرى ويدير كل شيء.
--   • جدول profiles: كل مستخدم يقرأ صفه فقط، والمالك يقرأ الكل.
--
-- ملاحظة مهمة: مفتاح service_role يتجاوز RLS تمامًا (bypass RLS).
-- النسخ الاحتياطي والاستيراد من السيرفر يستخدمان service_role،
-- لذلك لا تمنعهما هذه السياسات — وهما محميان بتحقق الجلسة في API.

-- ============================================================
-- دوال مساعدة (security definer حتى تقرأ profiles متجاوزةً RLS)
-- ============================================================
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'owner'
  );
$$;

create or replace function public.current_shop_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select shop_id from public.profiles where id = auth.uid();
$$;

-- ============================================================
-- تفعيل RLS على كل الجداول
-- ============================================================
alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.repairs enable row level security;
alter table public.repair_parts enable row level security;
alter table public.transactions enable row level security;
alter table public.cash_accounts enable row level security;
alter table public.closings enable row level security;
alter table public.inventory_items enable row level security;
alter table public.tickets enable row level security;
alter table public.subscriptions enable row level security;
alter table public.activity_log enable row level security;
alter table public.losses enable row level security;
alter table public.app_settings enable row level security;

-- منح الصلاحيات الأساسية لدور authenticated (RLS هو من يقيّد فعليًا)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on schema public to authenticated;

-- ============================================================
-- profiles
-- ============================================================
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (public.is_owner() or id = auth.uid());

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
  for insert with check (public.is_owner() or id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
  for update using (public.is_owner() or id = auth.uid())
  with check (public.is_owner() or id = auth.uid());

drop policy if exists profiles_delete on public.profiles;
create policy profiles_delete on public.profiles
  for delete using (public.is_owner());

-- ============================================================
-- shops
-- المالك يدير كل المحلات؛ عضو المحل يقرأ محله ويحدّث بياناته
-- (الاسم على الإيصال، الشعار، الهاتف...) أما الإيقاف والاشتراك
-- فلا يغيّرها إلا المالك من واجهة 3PLUS Control.
-- ============================================================
drop policy if exists shops_select on public.shops;
create policy shops_select on public.shops
  for select using (public.is_owner() or id = public.current_shop_id());

drop policy if exists shops_insert on public.shops;
create policy shops_insert on public.shops
  for insert with check (public.is_owner());

drop policy if exists shops_update on public.shops;
create policy shops_update on public.shops
  for update using (public.is_owner() or id = public.current_shop_id())
  with check (public.is_owner() or id = public.current_shop_id());

drop policy if exists shops_delete on public.shops;
create policy shops_delete on public.shops
  for delete using (public.is_owner());

-- ============================================================
-- سياسات الجداول المرتبطة بالمحل مباشرة (فيها عمود shop_id)
-- repairs, transactions, cash_accounts, closings,
-- inventory_items, tickets, subscriptions, activity_log, losses
-- ============================================================

-- repairs
drop policy if exists repairs_select on public.repairs;
create policy repairs_select on public.repairs
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists repairs_insert on public.repairs;
create policy repairs_insert on public.repairs
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists repairs_update on public.repairs;
create policy repairs_update on public.repairs
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists repairs_delete on public.repairs;
create policy repairs_delete on public.repairs
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

-- transactions
drop policy if exists transactions_select on public.transactions;
create policy transactions_select on public.transactions
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists transactions_insert on public.transactions;
create policy transactions_insert on public.transactions
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists transactions_update on public.transactions;
create policy transactions_update on public.transactions
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists transactions_delete on public.transactions;
create policy transactions_delete on public.transactions
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

-- cash_accounts
drop policy if exists cash_accounts_select on public.cash_accounts;
create policy cash_accounts_select on public.cash_accounts
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists cash_accounts_insert on public.cash_accounts;
create policy cash_accounts_insert on public.cash_accounts
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists cash_accounts_update on public.cash_accounts;
create policy cash_accounts_update on public.cash_accounts
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists cash_accounts_delete on public.cash_accounts;
create policy cash_accounts_delete on public.cash_accounts
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

-- closings
drop policy if exists closings_select on public.closings;
create policy closings_select on public.closings
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists closings_insert on public.closings;
create policy closings_insert on public.closings
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists closings_update on public.closings;
create policy closings_update on public.closings
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists closings_delete on public.closings;
create policy closings_delete on public.closings
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

-- inventory_items
drop policy if exists inventory_items_select on public.inventory_items;
create policy inventory_items_select on public.inventory_items
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists inventory_items_insert on public.inventory_items;
create policy inventory_items_insert on public.inventory_items
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists inventory_items_update on public.inventory_items;
create policy inventory_items_update on public.inventory_items
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists inventory_items_delete on public.inventory_items;
create policy inventory_items_delete on public.inventory_items
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

-- tickets (shop_id قد يكون null لتذاكر عامة — يراها المالك فقط حينها)
drop policy if exists tickets_select on public.tickets;
create policy tickets_select on public.tickets
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists tickets_insert on public.tickets;
create policy tickets_insert on public.tickets
  for insert with check (public.is_owner() or shop_id = public.current_shop_id() or shop_id is null);
drop policy if exists tickets_update on public.tickets;
create policy tickets_update on public.tickets
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists tickets_delete on public.tickets;
create policy tickets_delete on public.tickets
  for delete using (public.is_owner());

-- subscriptions
drop policy if exists subscriptions_select on public.subscriptions;
create policy subscriptions_select on public.subscriptions
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists subscriptions_insert on public.subscriptions;
create policy subscriptions_insert on public.subscriptions
  for insert with check (public.is_owner());
drop policy if exists subscriptions_update on public.subscriptions;
create policy subscriptions_update on public.subscriptions
  for update using (public.is_owner())
  with check (public.is_owner());
drop policy if exists subscriptions_delete on public.subscriptions;
create policy subscriptions_delete on public.subscriptions
  for delete using (public.is_owner());

-- activity_log (القراءة لأعضاء المحل، والكتابة من التطبيق)
drop policy if exists activity_log_select on public.activity_log;
create policy activity_log_select on public.activity_log
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists activity_log_insert on public.activity_log;
create policy activity_log_insert on public.activity_log
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists activity_log_update on public.activity_log;
create policy activity_log_update on public.activity_log
  for update using (public.is_owner())
  with check (public.is_owner());
drop policy if exists activity_log_delete on public.activity_log;
create policy activity_log_delete on public.activity_log
  for delete using (public.is_owner());

-- losses
drop policy if exists losses_select on public.losses;
create policy losses_select on public.losses
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists losses_insert on public.losses;
create policy losses_insert on public.losses
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists losses_update on public.losses;
create policy losses_update on public.losses
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists losses_delete on public.losses;
create policy losses_delete on public.losses
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

-- ============================================================
-- repair_parts: لا يوجد فيها shop_id مباشرة؛
-- الصلاحية تُستنتج من الصيانة الأم (repair_id -> repairs.shop_id)
-- ============================================================
drop policy if exists repair_parts_select on public.repair_parts;
create policy repair_parts_select on public.repair_parts
  for select using (
    public.is_owner()
    or exists (
      select 1 from public.repairs r
      where r.id = repair_parts.repair_id
        and r.shop_id = public.current_shop_id()
    )
  );
drop policy if exists repair_parts_insert on public.repair_parts;
create policy repair_parts_insert on public.repair_parts
  for insert with check (
    public.is_owner()
    or exists (
      select 1 from public.repairs r
      where r.id = repair_parts.repair_id
        and r.shop_id = public.current_shop_id()
    )
  );
drop policy if exists repair_parts_update on public.repair_parts;
create policy repair_parts_update on public.repair_parts
  for update using (
    public.is_owner()
    or exists (
      select 1 from public.repairs r
      where r.id = repair_parts.repair_id
        and r.shop_id = public.current_shop_id()
    )
  )
  with check (
    public.is_owner()
    or exists (
      select 1 from public.repairs r
      where r.id = repair_parts.repair_id
        and r.shop_id = public.current_shop_id()
    )
  );
drop policy if exists repair_parts_delete on public.repair_parts;
create policy repair_parts_delete on public.repair_parts
  for delete using (
    public.is_owner()
    or exists (
      select 1 from public.repairs r
      where r.id = repair_parts.repair_id
        and r.shop_id = public.current_shop_id()
    )
  );

-- ============================================================
-- app_settings: المالك فقط (قراءة وكتابة)
-- ============================================================
drop policy if exists app_settings_all on public.app_settings;
create policy app_settings_all on public.app_settings
  for all using (public.is_owner())
  with check (public.is_owner());
