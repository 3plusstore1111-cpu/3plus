-- ============================================================
-- 0010_notifications_supplier_payments_commissions.sql
-- إشعارات + دفعات موردين + عمولات موظفين + حالة "تم الإرجاع"
-- يُشغَّل مرة واحدة في Supabase SQL Editor.
-- ============================================================

-- 1) حالة جديدة للصيانة: returned (الجهاز رجع للعميل بدون صيانة)
--    + الفني المسؤول عن الصيانة (لحساب العمولة)
alter table public.repairs drop constraint if exists repairs_status_check;
alter table public.repairs
  add constraint repairs_status_check
  check (status in ('new', 'in_progress', 'ready', 'delivered', 'cancelled', 'returned'));

alter table public.repairs
  add column if not exists technician_id uuid references public.profiles (id) on delete set null;

-- 2) إعدادات عمولة الموظف على ملفه الشخصي
--    commission_type: none | percent_profit | percent_service | fixed
alter table public.profiles
  add column if not exists commission_type text not null default 'none'
    check (commission_type in ('none', 'percent_profit', 'percent_service', 'fixed'));
alter table public.profiles
  add column if not exists commission_value numeric not null default 0;

-- 3) الإشعارات داخل البرنامج
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  repair_id uuid references public.repairs (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_shop_created
  on public.notifications (shop_id, created_at desc);

-- قراءة الإشعار لكل مستخدم على حدة
create table if not exists public.notification_reads (
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id, user_id)
);

-- اشتراكات إشعارات التليفون (Web Push)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  shop_id uuid references public.shops (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- 4) دفعات الموردين (دفعة من المستحق)
create table if not exists public.supplier_payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  supplier_id uuid references public.suppliers (id) on delete set null,
  supplier_name text,
  amount numeric not null default 0,
  cash_account_id uuid references public.cash_accounts (id) on delete set null,
  note text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_supplier_payments_shop
  on public.supplier_payments (shop_id, created_at desc);

-- 5) عمولات الموظفين
--    status: pending (عند تسجيل الجهاز) | confirmed (عند التسليم) | paid (اتدفعت)
create table if not exists public.employee_commissions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  employee_id uuid references public.profiles (id) on delete set null,
  repair_id uuid references public.repairs (id) on delete cascade,
  amount numeric not null default 0,
  basis text not null default 'fixed',
  rate_value numeric not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'paid')),
  cash_account_id uuid references public.cash_accounts (id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (repair_id, employee_id)
);
create index if not exists idx_commissions_shop
  on public.employee_commissions (shop_id, created_at desc);

-- ============================================================
-- RLS + منح الصلاحيات (نفس نمط باقي الجداول)
-- ============================================================
alter table public.notifications enable row level security;
alter table public.notification_reads enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.supplier_payments enable row level security;
alter table public.employee_commissions enable row level security;

grant select, insert, update, delete on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;
grant select, insert, update, delete on public.notification_reads to authenticated;
grant select, insert, update, delete on public.notification_reads to service_role;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert, update, delete on public.supplier_payments to authenticated;
grant select, insert, update, delete on public.supplier_payments to service_role;
grant select, insert, update, delete on public.employee_commissions to authenticated;
grant select, insert, update, delete on public.employee_commissions to service_role;

-- notifications: أعضاء المحل + المالك
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

-- notification_reads: كل مستخدم قراءاته فقط
drop policy if exists notification_reads_all on public.notification_reads;
create policy notification_reads_all on public.notification_reads
  for all using (user_id = auth.uid() or public.is_owner())
  with check (user_id = auth.uid() or public.is_owner());

-- push_subscriptions: اشتراكات المستخدم نفسه فقط
drop policy if exists push_subscriptions_all on public.push_subscriptions;
create policy push_subscriptions_all on public.push_subscriptions
  for all using (user_id = auth.uid() or public.is_owner())
  with check (user_id = auth.uid() or public.is_owner());

-- supplier_payments: أعضاء المحل + المالك
drop policy if exists supplier_payments_select on public.supplier_payments;
create policy supplier_payments_select on public.supplier_payments
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists supplier_payments_insert on public.supplier_payments;
create policy supplier_payments_insert on public.supplier_payments
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists supplier_payments_update on public.supplier_payments;
create policy supplier_payments_update on public.supplier_payments
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists supplier_payments_delete on public.supplier_payments;
create policy supplier_payments_delete on public.supplier_payments
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

-- employee_commissions: المالك وصاحب المحل يرون الكل،
-- والموظف يرى عمولاته هو فقط
drop policy if exists employee_commissions_select on public.employee_commissions;
create policy employee_commissions_select on public.employee_commissions
  for select using (
    public.is_owner()
    or employee_id = auth.uid()
    or (
      shop_id = public.current_shop_id()
      and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role = 'shop_owner'
      )
    )
  );
drop policy if exists employee_commissions_insert on public.employee_commissions;
create policy employee_commissions_insert on public.employee_commissions
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists employee_commissions_update on public.employee_commissions;
create policy employee_commissions_update on public.employee_commissions
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists employee_commissions_delete on public.employee_commissions;
create policy employee_commissions_delete on public.employee_commissions
  for delete using (public.is_owner() or shop_id = public.current_shop_id());
