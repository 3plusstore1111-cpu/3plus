import { listRepairs } from "@/lib/data";
import { getShopContext } from "@/lib/shop-context";
import MaintenanceClient from "./MaintenanceClient";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const repairs = await listRepairs(shop.id, { limit: 200 });
  return <MaintenanceClient repairs={repairs} shopId={shop.id} />;
}
