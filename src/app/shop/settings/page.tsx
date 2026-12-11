import { listRepairs } from "@/lib/data";
import { canSeePartsCost, featureOn, getShopContext, isShopOwner } from "@/lib/shop-context";
import SettingsClient from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const repairs = await listRepairs(shop.id, { limit: 1000 });
  return (
    <SettingsClient
      shop={shop}
      isOwner={isShopOwner(profile)}
      receiptsEnabled={featureOn(shop, "receipts")}
      closingTimeEnabled={featureOn(shop, "closing_time")}
      staffLogEnabled={featureOn(shop, "staff_log")}
      exportEnabled={featureOn(shop, "export_reports")}
      showPartsCost={canSeePartsCost(profile)}
      repairs={repairs.map((r) => ({
        code: r.code,
        device_type: r.device_type,
        device_model: r.device_model,
        customer_name: r.customer_name,
        customer_phone: r.customer_phone,
        status: r.status,
        service_price: Number(r.service_price),
        // تكلفة القطع لا تصل أصلًا لمن لا يراها (تصدير CSV)
        parts_cost: canSeePartsCost(profile) ? Number(r.parts_cost) : 0,
        labour_cost: Number(r.labour_cost),
        deposit: Number(r.deposit),
        created_at: r.created_at,
      }))}
    />
  );
}
