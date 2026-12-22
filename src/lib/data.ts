import { createClient } from "@/lib/supabase/server";
import { addDays, businessDateOf } from "./auto-close";
import { profitOf, remainingOf } from "./utils";
import {
  parseSupplierPaymentNote,
  remainingDebtItems,
  type SupplierAllocation,
} from "./supplier-payments";
import type {
  ActivityLog,
  CashAccount,
  Closing,
  InventoryItem,
  Profile,
  Repair,
  RepairPart,
  Shop,
  Subscription,
  Supplier,
  Ticket,
  Transaction,
} from "./types";

/** الملف الشخصي للمستخدم الحالي (من جدول profiles) */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  return (data as Profile | null) ?? null;
}

/** محل المستخدم الحالي (لموظفي/صاحب المحل) */
export async function getMyShop(): Promise<Shop | null> {
  const profile = await getProfile();
  if (!profile?.shop_id) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("shops")
    .select("*")
    .eq("id", profile.shop_id)
    .maybeSingle();
  return (data as Shop | null) ?? null;
}

export async function getShopById(id: string): Promise<Shop | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shops")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return (data as Shop | null) ?? null;
}

export async function listShops(): Promise<Shop[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shops")
    .select("*")
    .order("created_at", { ascending: false });
  return (data as Shop[]) ?? [];
}

export async function listRepairs(
  shopId: string,
  opts?: { status?: string; search?: string; limit?: number },
): Promise<Repair[]> {
  const supabase = await createClient();
  let q = supabase
    .from("repairs")
    .select("*")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false });
  if (opts?.status) q = q.eq("status", opts.status);
  if (opts?.search) {
    const s = opts.search.trim();
    q = q.or(
      `customer_name.ilike.%${s}%,customer_phone.ilike.%${s}%,device_type.ilike.%${s}%,device_model.ilike.%${s}%,code.ilike.%${s}%`,
    );
  }
  if (opts?.limit) q = q.limit(opts.limit);
  const { data } = await q;
  return (data as Repair[]) ?? [];
}

export async function getRepair(
  shopId: string,
  id: string,
): Promise<Repair | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("repairs")
    .select("*")
    .eq("shop_id", shopId)
    .eq("id", id)
    .maybeSingle();
  return (data as Repair | null) ?? null;
}

/** عميل مجمّع من الصيانات (من عرض shop_customers — migration 0004) */
export interface ShopCustomer {
  shop_id: string;
  customer_key: string;
  customer_name: string;
  customer_phone: string | null;
  visits: number;
  total_paid: number;
  last_visit: string;
  last_device: string | null;
}

/** قائمة عملاء المحل مجمّعة تلقائيًا من الصيانات — لقسم العملاء والرسائل الجماعية */
export async function listShopCustomers(shopId: string): Promise<ShopCustomer[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shop_customers")
    .select("*")
    .eq("shop_id", shopId)
    .order("last_visit", { ascending: false });
  return (data as ShopCustomer[]) ?? [];
}

export async function listRepairParts(repairId: string): Promise<RepairPart[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("repair_parts")
    .select("*")
    .eq("repair_id", repairId);
  return (data as RepairPart[]) ?? [];
}

export async function listCashAccounts(shopId: string): Promise<CashAccount[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("cash_accounts")
    .select("*")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: true });
  return (data as CashAccount[]) ?? [];
}

export async function listTransactions(
  shopId: string,
  limit = 100,
): Promise<Transaction[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("transactions")
    .select("*")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data as Transaction[]) ?? [];
}

/** حركات يوم عمل واحد — نفس تقسيم التقفيل التلقائي (يوم المحل
 *  ينتهي عند موعد تقفيله، فشغل ما بعد منتصف الليل لمحل يقفل
 *  5 الفجر يُحسب في اليوم السابق)، حتى تتطابق أرقام صفحة
 *  التقفيل مع سجل التقفيل المحفوظ. نجيب نافذة UTC واسعة تغطي
 *  اليوم في الصيف (UTC+3) والشتاء (UTC+2) ثم نصفّي بتاريخ العمل. */
export async function listTransactionsForBusinessDate(
  shopId: string,
  date: string,
  closingTime: string | null,
): Promise<Transaction[]> {
  const supabase = await createClient();
  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const { data } = await supabase
    .from("transactions")
    .select("*")
    .eq("shop_id", shopId)
    .gte("created_at", `${prev}T20:00:00Z`)
    .lt("created_at", `${next}T23:00:00Z`)
    .order("created_at", { ascending: false });
  return ((data as Transaction[]) ?? []).filter(
    (x) => businessDateOf(x.created_at, closingTime) === date,
  );
}

export async function listClosings(
  shopId: string,
  limit = 30,
): Promise<Closing[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("closings")
    .select("*")
    .eq("shop_id", shopId)
    .order("date", { ascending: false })
    .limit(limit);
  return (data as Closing[]) ?? [];
}

export async function getTodayClosing(
  shopId: string,
  date: string,
): Promise<Closing | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("closings")
    .select("*")
    .eq("shop_id", shopId)
    .eq("date", date)
    .maybeSingle();
  return (data as Closing | null) ?? null;
}

export async function listInventory(shopId: string): Promise<InventoryItem[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("inventory_items")
    .select("*")
    .eq("shop_id", shopId)
    .order("name", { ascending: true });
  return (data as InventoryItem[]) ?? [];
}

export async function listSuppliers(shopId: string): Promise<Supplier[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("suppliers")
    .select("*")
    .eq("shop_id", shopId)
    .order("name", { ascending: true });
  return (data as Supplier[]) ?? [];
}

/** بند مستحق لمورد: قطعة آجلة، أو تكلفة قطع إجمالية آجلة (قطع بدون مخزون) */
export interface SupplierDebtItem {
  repair_id: string;
  repair_code: string;
  repair_date: string;
  /** اسم القطعة، أو null لبند تكلفة القطع الإجمالية */
  part_name: string | null;
  amount: number;
}

/** إجمالي ما يستحقه مورد + تفاصيل البنود */
export interface SupplierDebt {
  supplier_id: string;
  supplier_name: string;
  supplier_phone: string | null;
  /** المتبقي المستحق بعد خصم الدفعات */
  total: number;
  /** مجموع الدفعات المدفوعة للمورد */
  paid_total: number;
  items: SupplierDebtItem[];
}

export interface SupplierPayment {
  id: string;
  shop_id: string;
  supplier_id: string | null;
  supplier_name: string | null;
  amount: number;
  cash_account_id: string | null;
  note: string | null;
  created_at: string;
}

export async function listSupplierPayments(
  shopId: string,
): Promise<SupplierPayment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("supplier_payments")
    .select("*")
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data as SupplierPayment[]) ?? [];
}

/**
 * حساب الموردين: ما يستحقه كل مورد من القطع الآجلة (قراءة فقط).
 * - قطع آجلة (repair_parts.pay_status='credit' + supplier_id): التكلفة × الكمية.
 * - تكلفة قطع إجمالية آجلة (repairs.parts_pay_status='credit' + parts_supplier_id):
 *   تُحسب فقط للصيانات التي لا توجد لها صفوف قطع، حتى لا تُحسب تكلفة
 *   قطع المخزون مرتين.
 * الموردون بلا مستحقات لا يظهرون؛ يُحسب كل شيء داخل المحل الحالي
 * (RLS يعزل المحلات عن بعضها).
 */
export async function listSupplierDebts(
  shopId: string,
): Promise<SupplierDebt[]> {
  const supabase = await createClient();
  const [suppliersRes, repairsRes, partsRes, paymentsRes] =
    await Promise.all([
    supabase
      .from("suppliers")
      .select("id, name, phone")
      .eq("shop_id", shopId),
    supabase
      .from("repairs")
      .select("id, code, created_at, parts_cost, parts_supplier_id")
      .eq("shop_id", shopId)
      .eq("parts_pay_status", "credit")
      .not("parts_supplier_id", "is", null),
    supabase
      .from("repair_parts")
      .select(
        "repair_id, name, cost, qty, pay_status, supplier_id, repairs!inner(shop_id, code, created_at)",
      )
      .eq("repairs.shop_id", shopId),
    supabase
      .from("supplier_payments")
      .select("supplier_id, amount, note")
      .eq("shop_id", shopId),
  ]);
  if (suppliersRes.error || repairsRes.error || partsRes.error) return [];
  const paidBySupplier = new Map<string, number>();
  // توزيع كل دفعة على صياناتها (محفوظ في note) حتى تُخصم من
  // مستحق موردها هو فقط، لا من مورد آخر له قطع في نفس الصيانة.
  const allocationsBySupplier = new Map<string, SupplierAllocation[]>();
  const unallocatedBySupplier = new Map<string, number>();
  for (const p of paymentsRes.data ?? []) {
    if (!p.supplier_id) continue;
    paidBySupplier.set(
      p.supplier_id,
      (paidBySupplier.get(p.supplier_id) ?? 0) + Number(p.amount || 0),
    );
    const { allocations } = parseSupplierPaymentNote(
      (p as { note?: string | null }).note,
    );
    if (allocations.length > 0) {
      allocationsBySupplier.set(p.supplier_id, [
        ...(allocationsBySupplier.get(p.supplier_id) ?? []),
        ...allocations,
      ]);
    } else {
      // دفعة بلا توزيع محفوظ: تُخصم من أقدم بنود المورد عمومًا
      unallocatedBySupplier.set(
        p.supplier_id,
        (unallocatedBySupplier.get(p.supplier_id) ?? 0) +
          Number(p.amount || 0),
      );
    }
  }
  const suppliers = (suppliersRes.data ?? []) as {
    id: string;
    name: string;
    phone: string | null;
  }[];
  const creditRepairs = (repairsRes.data ?? []) as {
    id: string;
    code: string;
    created_at: string;
    parts_cost: number;
    parts_supplier_id: string;
  }[];
  const allParts = ((partsRes.data ?? []) as unknown as {
    repair_id: string;
    name: string;
    cost: number;
    qty: number;
    pay_status: string;
    supplier_id: string | null;
    repairs: { code: string; created_at: string };
  }[]);

  const bySupplier = new Map<string, SupplierDebt>();
  function addItem(supplierId: string, item: SupplierDebtItem) {
    const s = suppliers.find((x) => x.id === supplierId);
    if (!s) return;
    const d = bySupplier.get(supplierId) ?? {
      supplier_id: supplierId,
      supplier_name: s.name,
      supplier_phone: s.phone,
      total: 0,
      paid_total: paidBySupplier.get(supplierId) ?? 0,
      items: [],
    };
    d.items.push(item);
    d.total += item.amount;
    bySupplier.set(supplierId, d);
  }

  for (const p of allParts) {
    if (p.pay_status !== "credit" || !p.supplier_id) continue;
    // PostgREST يعيد العلاقة many-to-one ككائن واحد؛ نحمي القراءة لو جاءت مصفوفة
    const rep = Array.isArray(p.repairs) ? p.repairs[0] : p.repairs;
    if (!rep) continue;
    addItem(p.supplier_id, {
      repair_id: p.repair_id,
      repair_code: rep.code,
      repair_date: rep.created_at,
      part_name: p.name,
      amount: Number(p.cost) * p.qty,
    });
  }

  const partsByRepair = new Map<string, number>();
  for (const p of allParts) {
    partsByRepair.set(p.repair_id, (partsByRepair.get(p.repair_id) ?? 0) + 1);
  }
  for (const r of creditRepairs) {
    // صيانة لها صفوف قطع: تُحسب القطع الآجلة فقط، لا الإجمالي
    if ((partsByRepair.get(r.id) ?? 0) > 0) continue;
    addItem(r.parts_supplier_id, {
      repair_id: r.id,
      repair_code: r.code,
      repair_date: r.created_at,
      part_name: null,
      amount: Number(r.parts_cost),
    });
  }

  // خصم الدفعات من بنود كل مورد: البند المدفوع بالكامل يختفي،
  // والمدفوع جزئيًا يظهر بمتبقيه فقط. التوزيع المحفوظ يضمن أن
  // دفعة مورد لا تنقص مستحق مورد آخر في نفس الصيانة، وأن قلب
  // علامة الآجل عند الدفع الكامل من التفاصيل لا يخصم مرتين
  // (البند يخرج من الآجل أصلًا فلا يعود له ما يُخصم منه).
  for (const d of bySupplier.values()) {
    d.items = remainingDebtItems(
      d.items,
      allocationsBySupplier.get(d.supplier_id) ?? [],
      unallocatedBySupplier.get(d.supplier_id) ?? 0,
    );
    d.total = d.items.reduce((sum, i) => sum + i.amount, 0);
  }

  return [...bySupplier.values()]
    .filter((d) => d.total > 0)
    .map((d) => ({
      ...d,
      items: d.items.sort((a, b) =>
        b.repair_date.localeCompare(a.repair_date),
      ),
    }))
    .sort((a, b) => b.total - a.total);
}

export async function listTickets(shopId?: string): Promise<Ticket[]> {
  const supabase = await createClient();
  let q = supabase
    .from("tickets")
    .select("*")
    .order("created_at", { ascending: false });
  if (shopId) q = q.eq("shop_id", shopId);
  const { data } = await q;
  return (data as Ticket[]) ?? [];
}

export async function listActivityLog(
  shopId?: string,
  limit = 100,
): Promise<ActivityLog[]> {
  const supabase = await createClient();
  let q = supabase
    .from("activity_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (shopId) q = q.eq("shop_id", shopId);
  const { data } = await q;
  return (data as ActivityLog[]) ?? [];
}

export async function listSubscriptions(
  shopId?: string,
): Promise<Subscription[]> {
  const supabase = await createClient();
  let q = supabase
    .from("subscriptions")
    .select("*")
    .order("end_date", { ascending: false });
  if (shopId) q = q.eq("shop_id", shopId);
  const { data } = await q;
  return (data as Subscription[]) ?? [];
}

/** تسجيل عملية في سجل الموظفين */
export async function logActivity(
  shopId: string | null,
  action: string,
  details?: string,
): Promise<void> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    await supabase.from("activity_log").insert({
      shop_id: shopId,
      user_id: user?.id ?? null,
      action,
      details: details ?? null,
    });
  } catch {
    /* السجل ثانوي — لا يوقف العملية الأساسية */
  }
}

export interface ShopStats {
  totalRepairs: number;
  inShop: number;
  ready: number;
  overdue: number;
  collected: number;
  dueTotal: number;
  totalProfit: number;
}

/** إحصاءات الرئيسية ولوحة التحكم — محسوبة من البيانات الفعلية */
export async function getShopStats(shopId: string): Promise<ShopStats> {
  const repairs = await listRepairs(shopId, { limit: 1000 });
  const txs = await listTransactions(shopId, 1000);
  const inShop = repairs.filter(
    (r) => r.status === "new" || r.status === "in_progress",
  ).length;
  const ready = repairs.filter((r) => r.status === "ready").length;
  const overdue = repairs.filter((r) => r.status === "new").length;
  const collected = txs
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + Number(t.amount || 0), 0);
  const dueTotal = repairs
    .filter((r) => r.status !== "delivered" && r.status !== "cancelled" && r.status !== "returned")
    .reduce((s, r) => s + remainingOf(r), 0);
  const totalProfit = repairs
    .filter((r) => r.status === "delivered")
    .reduce((s, r) => s + profitOf(r), 0);
  return {
    totalRepairs: repairs.length,
    inShop,
    ready,
    overdue,
    collected,
    dueTotal,
    totalProfit,
  };
}
