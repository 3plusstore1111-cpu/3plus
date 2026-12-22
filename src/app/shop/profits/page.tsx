import { createClient } from "@/lib/supabase/server";
import { listClosings, listRepairs } from "@/lib/data";
import { canSeePartsCost, featureOn, getShopContext, hideProfits } from "@/lib/shop-context";
import ProfitsClient from "./ProfitsClient";

export const dynamic = "force-dynamic";

export default async function ProfitsPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const [repairs, closings] = await Promise.all([
    listRepairs(shop.id, { limit: 1000 }),
    listClosings(shop.id, 100),
  ]);
  // القطع المستخدمة — للتحليلات (أكثر قطعة تغييرًا)
  let parts: { name: string; qty: number; repair_id: string }[] = [];
  try {
    const supabase = await createClient();
    const ids = repairs.map((r) => r.id);
    if (ids.length > 0) {
      const { data } = await supabase
        .from("repair_parts")
        .select("name, qty, repair_id")
        .in("repair_id", ids);
      parts = (data ?? []) as typeof parts;
    }
  } catch {
    parts = [];
  }
  // عمولات الموظفين المؤكدة/المدفوعة — تُخصم من صافي الربح
  let commissions: { amount: number; created_at: string }[] = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("employee_commissions")
      .select("amount, created_at")
      .eq("shop_id", shop.id)
      .in("status", ["confirmed", "paid"]);
    commissions = (data ?? []) as typeof commissions;
  } catch {
    commissions = [];
  }
  return (
    <ProfitsClient
      repairs={repairs}
      closings={closings}
      parts={parts}
      commissions={commissions}
      closingTime={shop.closing_time}
      hidden={hideProfits(profile) || !canSeePartsCost(profile)}
      advancedEnabled={featureOn(shop, "advanced_reports")}
      analyticsEnabled={featureOn(shop, "analytics")}
    />
  );
}
