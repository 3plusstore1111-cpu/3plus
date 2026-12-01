import { listRepairs } from "@/lib/data";
import { featureOn, getShopContext } from "@/lib/shop-context";
import CustomersClient from "./CustomersClient";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const repairs = await listRepairs(shop.id, { limit: 1000 });
  return (
    <CustomersClient
      repairs={repairs}
      enabled={featureOn(shop, "customers_broadcast")}
    />
  );
}
