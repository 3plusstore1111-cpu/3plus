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
