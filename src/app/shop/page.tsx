import { listRepairs } from "@/lib/data";
import { canSeePartsCost, getShopContext, hideProfits } from "@/lib/shop-context";
import HomeClient from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function ShopHome() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const all = await listRepairs(shop.id, { limit: 1000 });
  // لقطة لحظة الطلب في مكوّن خادم (يُعرض مرة واحدة لكل طلب).
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const newCount = all.filter((r) => r.status === "new").length;
  const readyCount = all.filter((r) => r.status === "ready").length;
  const overdueCount = all.filter(
    (r) =>
      (r.status === "new" || r.status === "in_progress") &&
      now - new Date(r.created_at).getTime() > 7 * 86400000,
  ).length;
  return (
    <HomeClient
      latest={all.slice(0, 5)}
      newCount={newCount}
      readyCount={readyCount}
      overdueCount={overdueCount}
      hideDashboard={hideProfits(profile) || !canSeePartsCost(profile)}
    />
  );
}
