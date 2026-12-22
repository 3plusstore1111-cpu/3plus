import type { SupabaseClient } from "@supabase/supabase-js";
import { profitOf } from "./utils";

export type CommissionType =
  | "none"
  | "percent_profit"
  | "percent_service"
  | "fixed";

export interface StaffMember {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string;
  commission_type: CommissionType;
  commission_value: number;
}

export async function fetchStaff(): Promise<StaffMember[]> {
  try {
    const res = await fetch("/api/shop/staff");
    if (!res.ok) return [];
    const data = await res.json();
    return (data.staff ?? []) as StaffMember[];
  } catch {
    return [];
  }
}

/** مبلغ عمولة صيانة حسب إعداد الفني */
export function commissionAmount(
  staff: StaffMember | undefined,
  repair: {
    service_price: number;
    discount?: number;
    parts_cost: number;
    labour_cost: number;
  },
): number {
  if (!staff || staff.commission_type === "none") return 0;
  const value = Number(staff.commission_value || 0);
  if (value <= 0) return 0;
  if (staff.commission_type === "fixed") return value;
  if (staff.commission_type === "percent_service") {
    const net = Number(repair.service_price) - Number(repair.discount ?? 0);
    return Math.max(0, (net * value) / 100);
  }
  // percent_profit
  return Math.max(0, (profitOf(repair) * value) / 100);
}

/**
 * مزامنة عمولة صيانة مع الفني الحالي: تُنشأ/تُحدَّث وهي "معلقة"
 * عند تسجيل الجهاز أو تعديله، وتُعاد حسابها لو تغيّرت الأرقام
 * حتى وهي "مؤكدة" بعد التسليم. تُحذف (معلقة أو مؤكدة) إن لم
 * يعد للفني عمولة أو تغيّر الفني. المدفوعة لا تُمس أبدًا.
 * لا تُفشل العملية الأصلية أبدًا.
 */
export async function syncCommission(
  supabase: SupabaseClient,
  input: {
    shopId: string;
    repairId: string;
    staff: StaffMember | undefined;
    repair: {
      service_price: number;
      discount?: number;
      parts_cost: number;
      labour_cost: number;
    };
  },
): Promise<void> {
  try {
    const amount = commissionAmount(input.staff, input.repair);
    if (!input.staff || amount <= 0) {
      await supabase
        .from("employee_commissions")
        .delete()
        .eq("repair_id", input.repairId)
        .in("status", ["pending", "confirmed"]);
      return;
    }
    // عمولة فني سابق (معلقة أو مؤكدة) على نفس الصيانة تُحذف
    await supabase
      .from("employee_commissions")
      .delete()
      .eq("repair_id", input.repairId)
      .in("status", ["pending", "confirmed"])
      .neq("employee_id", input.staff.id);
    const { data: existing } = await supabase
      .from("employee_commissions")
      .select("id, status")
      .eq("repair_id", input.repairId)
      .eq("employee_id", input.staff.id)
      .maybeSingle();
    if (existing && existing.status === "paid") return;
    const payload = {
      shop_id: input.shopId,
      employee_id: input.staff.id,
      repair_id: input.repairId,
      amount,
      basis: input.staff.commission_type,
      rate_value: Number(input.staff.commission_value || 0),
      // المؤكدة تظل مؤكدة عند إعادة الحساب بعد تعديل الصيانة
      status: existing?.status === "confirmed" ? "confirmed" : "pending",
    };
    if (existing) {
      await supabase
        .from("employee_commissions")
        .update(payload)
        .eq("id", existing.id);
    } else {
      await supabase.from("employee_commissions").insert(payload);
    }
  } catch {
    // العمولة لا توقف تسجيل الصيانة أبدًا
  }
}

/** تأكيد عمولة الصيانة عند التسليم */
export async function confirmCommission(
  supabase: SupabaseClient,
  repairId: string,
): Promise<void> {
  try {
    await supabase
      .from("employee_commissions")
      .update({ status: "confirmed" })
      .eq("repair_id", repairId)
      .eq("status", "pending");
  } catch {
    // بصمت
  }
}

export interface CommissionPaymentPlan {
  /** صفوف تُدفع بالكامل */
  payFull: { id: string; amount: number }[];
  /** صف يُدفع جزئيًا: الجزء المدفوع يبقى مرتبطًا بالصيانة،
   *  والباقي ينتقل لصف مؤكد جديد بلا صيانة حتى لا تُعاد
   *  حسابه أو يُدفع مرتين عند تعديل الصيانة لاحقًا */
  split: { id: string; paidAmount: number; remainderAmount: number } | null;
}

/** خطة دفع عمولة: أقدم المؤكدة أولًا (FIFO) بقدر المبلغ */
export function planCommissionPayment(
  confirmed: { id: string; amount: number; created_at: string }[],
  amount: number,
): CommissionPaymentPlan {
  const oldestFirst = [...confirmed].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );
  const plan: CommissionPaymentPlan = { payFull: [], split: null };
  let remaining = Math.round(amount * 100) / 100;
  for (const row of oldestFirst) {
    if (remaining <= 0) break;
    const amt = Math.round(Number(row.amount || 0) * 100) / 100;
    if (amt <= 0) continue;
    if (remaining >= amt) {
      plan.payFull.push({ id: row.id, amount: amt });
      remaining = Math.round((remaining - amt) * 100) / 100;
    } else {
      plan.split = {
        id: row.id,
        paidAmount: remaining,
        remainderAmount: Math.round((amt - remaining) * 100) / 100,
      };
      remaining = 0;
    }
  }
  return plan;
}
