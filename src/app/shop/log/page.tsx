import { listRepairs } from "@/lib/data";
import { canSeePartsCost, getShopContext } from "@/lib/shop-context";
import LogClient from "./LogClient";

export const dynamic = "force-dynamic";

export default async function LogPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const repairs = await listRepairs(shop.id, { limit: 200 });
  return <LogClient repairs={repairs} closingTime={shop.closing_time} showPartsCost={canSeePartsCost(profile)} />;
}
