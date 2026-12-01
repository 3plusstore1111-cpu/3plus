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
