import { listCashAccounts, listInventory } from "@/lib/data";
import { featureOn, getShopContext } from "@/lib/shop-context";
import NewRepairClient from "./NewRepairClient";

export const dynamic = "force-dynamic";

export default async function NewMaintenancePage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const accounts = await listCashAccounts(shop.id);
  const inventory = featureOn(shop, "inventory")
    ? await listInventory(shop.id)
    : [];
  return (
    <NewRepairClient
      shop={shop}
      accounts={accounts}
      inventory={inventory}
      inventoryEnabled={featureOn(shop, "inventory")}
    />
  );
}
