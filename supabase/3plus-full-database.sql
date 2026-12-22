-- 3PLUS — المخطط الأساسي لقاعدة البيانات (Supabase / Postgres)
-- الملف 0001: إنشاء الجداول والفهارس والمشغّلات
-- يُشغَّل أولًا من SQL Editor في Supabase، قبل 0002 و0003.
-- لا توجد أي بيانات اعتماد هنا؛ كل شيء مخطط فقط.
-- ترتيب الجداول يحترم المفاتيح الأجنبية (الأب قبل الابن).

-- ============================================================
-- دالة مشتركة: تحديث عمود updated_at تلقائيًا عند التعديل
-- ============================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- shops: المحلات (العملاء)
-- ============================================================
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  address text,
  owner_email text,
  is_active boolean not null default true,
  features jsonb not null default '{}'::jsonb,
  colors jsonb not null default '{"primary": "#f3c545"}'::jsonb,
  template text not null default 'big-cards',
  receipt_name text,
  logo_url text,
  support_phone text,
  support_whatsapp text,
  workday_start text,
  closing_time text,
  subscription_end_date date,
  subscription_status text not null default 'active'
    check (subscription_status in ('active', 'expiring', 'expired', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- profiles: ملفات المستخدمين (مالك النظام / صاحب محل / موظف)
-- id يطابق auth.users.id — يُنشأ صف عند التسجيل
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role text not null default 'shop_owner'
    check (role in ('owner', 'shop_owner', 'employee')),
  shop_id uuid references public.shops (id) on delete set null,
  full_name text,
  permissions jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- cash_accounts: حسابات النقدية (الدرج)
-- ============================================================
create table if not exists public.cash_accounts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null,
  opening_balance numeric not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================
-- inventory_items: مخزون قطع الغيار
-- ============================================================
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null,
  code text,
  cost_price numeric not null default 0,
  sale_price numeric not null default 0,
  quantity integer not null default 0,
  low_stock_threshold integer not null default 2,
  created_at timestamptz not null default now()
);

-- ============================================================
-- repairs: الصيانات
-- الربح المتوقع = service_price - parts_cost - labour_cost
-- المتبقي = service_price - deposit
-- ============================================================
create table if not exists public.repairs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  code text not null,
  device_type text,
  device_model text,
  customer_name text,
  customer_phone text,
  contact_method text not null default 'whatsapp'
    check (contact_method in ('whatsapp', 'call')),
  fault_description text,
  device_condition text,
  service_price numeric not null default 0,
  parts_cost numeric not null default 0,
  labour_cost numeric not null default 0,
  deposit numeric not null default 0,
  deposit_account_id uuid references public.cash_accounts (id) on delete set null,
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'ready', 'delivered', 'cancelled')),
  warranty_months integer not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint repairs_shop_code_unique unique (shop_id, code)
);

-- ============================================================
-- repair_parts: قطع الغيار المستخدمة في كل صيانة
-- ============================================================
create table if not exists public.repair_parts (
  id uuid primary key default gen_random_uuid(),
  repair_id uuid not null references public.repairs (id) on delete cascade,
  inventory_item_id uuid references public.inventory_items (id) on delete set null,
  name text not null,
  cost numeric not null default 0,
  sale_price numeric not null default 0,
  qty integer not null default 1,
  created_at timestamptz not null default now()
);

-- ============================================================
-- transactions: الحركات المالية (الدرج)
-- type: income دخل | expense مصروف | transfer تحويل
--       loss خسارة | refund مرتجع | parts قطع غيار | labour شغل
-- ============================================================
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  cash_account_id uuid references public.cash_accounts (id) on delete set null,
  type text not null
    check (type in ('income', 'expense', 'transfer', 'loss', 'refund', 'parts', 'labour')),
  amount numeric not null default 0,
  description text,
  repair_id uuid references public.repairs (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- closings: التقفيل اليومي
-- رصيد الإغلاق يرحَّل تلقائيًا كرصيد افتتاحي لليوم التالي (منطق التطبيق)
-- ============================================================
create table if not exists public.closings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  date date not null,
  opening_balance numeric not null default 0,
  collected numeric not null default 0,
  parts_cost numeric not null default 0,
  labour_cost numeric not null default 0,
  expenses numeric not null default 0,
  losses numeric not null default 0,
  net_profit numeric not null default 0,
  closing_balance numeric not null default 0,
  created_at timestamptz not null default now(),
  constraint closings_shop_date_unique unique (shop_id, date)
);

-- ============================================================
-- tickets: تذاكر الدعم الفني (من المحلات إلى المالك)
-- ============================================================
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shops (id) on delete set null,
  sender_name text,
  type text,
  message text not null,
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'answered', 'closed')),
  reply text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- subscriptions: الاشتراكات المدفوعة لكل محل
-- ============================================================
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  plan text,
  start_date date,
  end_date date,
  status text not null default 'active'
    check (status in ('active', 'expiring', 'expired', 'cancelled')),
  amount numeric not null default 0,
  created_at timestamptz not null default now()
);

-- ============================================================
-- activity_log: سجل الموظفين والعمليات
-- ============================================================
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shops (id) on delete set null,
  user_id uuid references public.profiles (id) on delete set null,
  action text not null,
  details text,
  created_at timestamptz not null default now()
);

-- ============================================================
-- losses: الخسائر والمرتجعات
-- ============================================================
create table if not exists public.losses (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  description text not null,
  amount numeric not null default 0,
  related_repair_id uuid references public.repairs (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================
-- app_settings: إعدادات عامة للتطبيق (مفتاح/قيمة)
-- مثال: أرقام الدعم الافتراضية، إعدادات عامة للمالك
-- ============================================================
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ============================================================
-- الفهارس (للأداء: البحث برقم العميل، فلترة الحالة، التقارير)
-- ============================================================
create index if not exists idx_profiles_shop_id on public.profiles (shop_id);
create index if not exists idx_profiles_role on public.profiles (role);

create index if not exists idx_repairs_shop_id on public.repairs (shop_id);
create index if not exists idx_repairs_customer_phone on public.repairs (customer_phone);
create index if not exists idx_repairs_customer_name on public.repairs (customer_name);
create index if not exists idx_repairs_status on public.repairs (status);
create index if not exists idx_repairs_created_at on public.repairs (created_at desc);
create index if not exists idx_repairs_shop_status on public.repairs (shop_id, status);

create index if not exists idx_repair_parts_repair_id on public.repair_parts (repair_id);
create index if not exists idx_repair_parts_inventory_item_id on public.repair_parts (inventory_item_id);

create index if not exists idx_transactions_shop_id on public.transactions (shop_id);
create index if not exists idx_transactions_created_at on public.transactions (created_at desc);
create index if not exists idx_transactions_type on public.transactions (type);
create index if not exists idx_transactions_repair_id on public.transactions (repair_id);
create index if not exists idx_transactions_shop_created on public.transactions (shop_id, created_at desc);

create index if not exists idx_cash_accounts_shop_id on public.cash_accounts (shop_id);

create index if not exists idx_closings_shop_id on public.closings (shop_id);
create index if not exists idx_closings_date on public.closings (date desc);

create index if not exists idx_inventory_items_shop_id on public.inventory_items (shop_id);
create index if not exists idx_inventory_items_code on public.inventory_items (shop_id, code);

create index if not exists idx_tickets_shop_id on public.tickets (shop_id);
create index if not exists idx_tickets_status on public.tickets (status);
create index if not exists idx_tickets_created_at on public.tickets (created_at desc);

create index if not exists idx_subscriptions_shop_id on public.subscriptions (shop_id);
create index if not exists idx_subscriptions_status on public.subscriptions (status);
create index if not exists idx_subscriptions_end_date on public.subscriptions (end_date);

create index if not exists idx_activity_log_shop_id on public.activity_log (shop_id);
create index if not exists idx_activity_log_created_at on public.activity_log (created_at desc);
create index if not exists idx_activity_log_user_id on public.activity_log (user_id);

create index if not exists idx_losses_shop_id on public.losses (shop_id);
create index if not exists idx_losses_created_at on public.losses (created_at desc);

-- ============================================================
-- مشغّلات updated_at
-- ============================================================
drop trigger if exists trg_repairs_updated_at on public.repairs;
create trigger trg_repairs_updated_at
  before update on public.repairs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_shops_updated_at on public.shops;
create trigger trg_shops_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();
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

-- ============================================================
-- 0005_grants.sql — صلاحيات قاعدة البيانات لدور service_role
-- (كل عمليات السيرفر تعمل بمفتاح service_role؛ بدون GRANT يفشل
-- الاستعلام بخطأ "permission denied for table profiles")
-- ============================================================

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on public.shop_customers to service_role;

-- ============================================================
-- 0006_supplier_credit.sql — حالة دفع قطعة الغيار للمورد
-- ('paid' = كاش/مدفوعة، 'credit' = آجل/مستحقة للمورد)
-- ============================================================

alter table public.repair_parts
  add column if not exists pay_status text not null default 'paid'
  check (pay_status in ('paid', 'credit'));
-- ============================================================
-- 0007_suppliers.sql — جدول الموردين وربط قطع الغيار بالمورد
-- ============================================================
-- لماذا: يعرف المحل كل قطعة غيار جايّة من أنهي مورد (اسم + رقم
-- هاتف)، حتى يتابع ديون الموردين وحساباته معهم.
-- - جدول suppliers خاص بكل محل (shop_id) ومعزول بـ RLS مثل باقي
--   جداول المحل (inventory_items وغيرها).
-- - عمود supplier_id في repair_parts يربط القطعة بالمورد
--   (اختياري، وعند حذف المورد يصبح null).
-- ملاحظة: منح الصلاحيات هنا صريحة لأن منح 0002/0005 على
-- "كل الجداول" يغطي فقط الجداول الموجودة وقت تنفيذها.
-- ============================================================

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_suppliers_shop_id on public.suppliers (shop_id);

alter table public.suppliers enable row level security;

grant select, insert, update, delete on public.suppliers to authenticated;
grant select, insert, update, delete on public.suppliers to service_role;

drop policy if exists suppliers_select on public.suppliers;
create policy suppliers_select on public.suppliers
  for select using (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists suppliers_insert on public.suppliers;
create policy suppliers_insert on public.suppliers
  for insert with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists suppliers_update on public.suppliers;
create policy suppliers_update on public.suppliers
  for update using (public.is_owner() or shop_id = public.current_shop_id())
  with check (public.is_owner() or shop_id = public.current_shop_id());
drop policy if exists suppliers_delete on public.suppliers;
create policy suppliers_delete on public.suppliers
  for delete using (public.is_owner() or shop_id = public.current_shop_id());

alter table public.repair_parts
  add column if not exists supplier_id uuid references public.suppliers (id) on delete set null;
-- ============================================================
-- 0008_repair_parts_supplier.sql — مورد وحالة دفع تكلفة القطع
-- الإجمالية للصيانة (بدون مخزون)
-- ============================================================
-- لماذا: كثير من المحلات لا تستخدم المخزون؛ يشتري المحل قطعة
-- الغيار وقتها من مورد (غالبًا آجلًا) ويريد تسجيلها بجانب خانة
-- "تكلفة القطع" الإجمالية في خطوة 3 من إضافة الصيانة: من أي مورد
-- جاءت القطعة، وهل هي كاش أم آجل.
-- - parts_supplier_id: المورد (اختياري، وعند حذف المورد يصبح null).
-- - parts_pay_status: 'paid' = كاش/مدفوعة (الافتراضي)،
--   'credit' = آجل/مستحقة للمورد.
-- الصفوف القديمة تُحسب مدفوعة افتراضيًا حتى لا يتغيّر أي حساب.
-- زر "تم الدفع للمورد" (الإجمالي أو لكل قطعة) يقلب الحالة فقط
-- إلى 'paid' ولا يُدخل أي قيد مالي جديد — المبلغ يخرج مرة واحدة
-- عبر زر "دفع تكلفة القطع" الموجود أصلًا، حتى لا يُحسب مرتين.
-- زر "دفع تكلفة القطع" نفسه يغلق آجلات المورد لهذه الصيانة
-- (الإجمالي + قطع المخزون الآجلة) لأنه يعني "دفعت للمورد".
-- ============================================================

alter table public.repairs
  add column if not exists parts_supplier_id uuid references public.suppliers (id) on delete set null;

alter table public.repairs
  add column if not exists parts_pay_status text not null default 'paid'
  check (parts_pay_status in ('paid', 'credit'));

-- ============================================================
-- 0009_repair_discount.sql — خصم على الصيانة
-- ============================================================
-- لماذا: أحيانًا يعطي المحل للعميل خصمًا على سعر الصيانة
-- (مفاصلة أو عرض). الخصم يقلّل ما يدفعه العميل والربح معًا:
-- - السعر الفعلي الذي يدفعه العميل = service_price − discount
-- - المتبقي = (service_price − discount) − deposit
-- - الربح = (service_price − discount) − parts_cost − labour_cost
-- الصفوف القديمة خصمها 0 افتراضيًا حتى لا يتغيّر أي حساب.
-- ============================================================

alter table public.repairs
  add column if not exists discount numeric not null default 0;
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
