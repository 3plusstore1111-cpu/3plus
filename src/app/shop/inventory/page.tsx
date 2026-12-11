import { listInventory } from "@/lib/data";
import { canSeePartsCost, featureOn, getShopContext } from "@/lib/shop-context";
import InventoryClient from "./InventoryClient";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const items = await listInventory(shop.id);
  return (
    <InventoryClient
      shopId={shop.id}
      items={items}
      enabled={featureOn(shop, "inventory")}
      showPartsCost={canSeePartsCost(profile)}
    />
  );
}
