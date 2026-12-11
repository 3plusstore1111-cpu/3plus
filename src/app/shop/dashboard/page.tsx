import { getShopStats, listRepairs } from "@/lib/data";
import { canSeePartsCost, getShopContext, hideProfits } from "@/lib/shop-context";
import DashboardClient from "./DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const stats = await getShopStats(shop.id);
  const latest = await listRepairs(shop.id, { limit: 10 });
  return (
    <DashboardClient
      stats={stats}
      latest={latest}
      hidden={hideProfits(profile) || !canSeePartsCost(profile)}
    />
  );
}
