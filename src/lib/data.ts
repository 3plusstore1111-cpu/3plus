import { createClient } from "@/lib/supabase/server";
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
    .filter((r) => r.status !== "delivered" && r.status !== "cancelled")
    .reduce(
      (s, r) => s + Math.max(0, Number(r.service_price) - Number(r.deposit)),
      0,
    );
  const totalProfit = repairs
    .filter((r) => r.status === "delivered")
    .reduce(
      (s, r) =>
        s +
        (Number(r.service_price) -
          Number(r.parts_cost) -
          Number(r.labour_cost)),
      0,
    );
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
