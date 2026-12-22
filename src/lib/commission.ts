import type { SupabaseClient } from "@supabase/supabase-js";
import { profitOf } from "@/lib/utils";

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
 * عند تسجيل الجهاز أو تعديله، وتُحذف المعلقة إن لم يعد للفني
 * عمولة أو تغيّر الفني. العمولة المؤكدة/المدفوعة لا تُمس.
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
        .eq("status", "pending");
      return;
    }
    // عمولة فني سابق معلقة على نفس الصيانة تُحذف
    await supabase
      .from("employee_commissions")
      .delete()
      .eq("repair_id", input.repairId)
      .eq("status", "pending")
      .neq("employee_id", input.staff.id);
    const { data: existing } = await supabase
      .from("employee_commissions")
      .select("id, status")
      .eq("repair_id", input.repairId)
      .eq("employee_id", input.staff.id)
      .maybeSingle();
    if (existing && existing.status !== "pending") return;
    const payload = {
      shop_id: input.shopId,
      employee_id: input.staff.id,
      repair_id: input.repairId,
      amount,
      basis: input.staff.commission_type,
      rate_value: Number(input.staff.commission_value || 0),
      status: "pending",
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
