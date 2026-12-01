import { createClient } from "@/lib/supabase/server";
import { listCashAccounts, listRepairs } from "@/lib/data";
import { getShopContext } from "@/lib/shop-context";
import type { Loss } from "@/lib/types";
import ReturnsClient from "./ReturnsClient";

export const dynamic = "force-dynamic";

export default async function ReturnsPage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const [repairs, accounts] = await Promise.all([
    listRepairs(shop.id, { limit: 200 }),
    listCashAccounts(shop.id),
  ]);
  let losses: Loss[] = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("losses")
      .select("*")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(100);
    losses = (data as Loss[]) ?? [];
  } catch {
    losses = [];
  }
  return (
    <ReturnsClient
      shopId={shop.id}
      losses={losses}
      repairs={repairs}
      accounts={accounts}
    />
  );
}
