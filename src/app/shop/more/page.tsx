import { canSeePartsCost, featureOn, getShopContext, hideProfits, isShopOwner } from "@/lib/shop-context";
import MoreClient from "./MoreClient";

export const dynamic = "force-dynamic";

export default async function MorePage() {
  const { profile, shop } = await getShopContext();
  return (
    <MoreClient
      hideDashboard={hideProfits(profile) || !canSeePartsCost(profile)}
      inventoryEnabled={featureOn(shop, "inventory")}
      dueEnabled={featureOn(shop, "due_alerts")}
      qrEnabled={featureOn(shop, "qr_tracking")}
      customersEnabled={featureOn(shop, "customers_broadcast")}
      // الموردون مفعّلون افتراضيًا لكل محل؛ المالك يستطيع إيقافهم من
      // Control ← إدارة المميزات.
      suppliersEnabled={shop?.features?.suppliers !== false}
      staffEnabled={isShopOwner(profile)}
    />
  );
}
