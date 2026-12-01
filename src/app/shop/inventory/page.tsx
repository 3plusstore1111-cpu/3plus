import { listInventory } from "@/lib/data";
import { featureOn, getShopContext } from "@/lib/shop-context";
import InventoryClient from "./InventoryClient";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const items = await listInventory(shop.id);
  return (
    <InventoryClient
      shopId={shop.id}
      items={items}
      enabled={featureOn(shop, "inventory")}
    />
  );
}
