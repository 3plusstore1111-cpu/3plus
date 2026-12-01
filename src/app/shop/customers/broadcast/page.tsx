import { listShopCustomers } from "@/lib/data";
import { featureOn, getShopContext } from "@/lib/shop-context";
import BroadcastClient from "./BroadcastClient";

export const dynamic = "force-dynamic";

export default async function BroadcastPage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const customers = await listShopCustomers(shop.id);
  return (
    <BroadcastClient
      customers={customers}
      shopName={shop.receipt_name || shop.name}
      enabled={featureOn(shop, "customers_broadcast")}
    />
  );
}
