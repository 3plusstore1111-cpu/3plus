import { listCashAccounts, listInventory, listSuppliers } from "@/lib/data";
import { canSeePartsCost, featureOn, getShopContext } from "@/lib/shop-context";
import NewRepairClient from "./NewRepairClient";

export const dynamic = "force-dynamic";

export default async function NewMaintenancePage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const accounts = await listCashAccounts(shop.id);
  const inventory = featureOn(shop, "inventory")
    ? await listInventory(shop.id)
    : [];
  const suppliers = await listSuppliers(shop.id);
  return (
    <NewRepairClient
      shop={shop}
      accounts={accounts}
      inventory={inventory}
      suppliers={suppliers}
      inventoryEnabled={featureOn(shop, "inventory")}
      showPartsCost={canSeePartsCost(profile)}
    />
  );
}
