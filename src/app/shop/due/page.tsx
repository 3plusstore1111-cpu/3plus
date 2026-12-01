import { listRepairs } from "@/lib/data";
import { getShopContext } from "@/lib/shop-context";
import DueClient from "./DueClient";

export const dynamic = "force-dynamic";

export default async function DuePage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const repairs = await listRepairs(shop.id, { limit: 1000 });
  return <DueClient repairs={repairs} shopName={shop.name} />;
}
