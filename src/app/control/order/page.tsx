import { createClient } from "@/lib/supabase/server";
import { listShops } from "@/lib/data";
import { parseSectionOrder } from "@/lib/sections";
import OrderClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlOrderPage() {
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  const savedOrders: Record<string, string[]> = {};
  try {
    shops = await listShops();
    const supabase = await createClient();
    const { data } = await supabase
      .from("app_settings")
      .select("key, value")
      .like("key", "section_order_%");
    for (const row of data ?? []) {
      const shopId = String(row.key).replace("section_order_", "");
      const parsed = parseSectionOrder(row.value);
      if (parsed) savedOrders[shopId] = parsed;
    }
  } catch {
    shops = [];
  }
  return <OrderClient shops={shops} savedOrders={savedOrders} />;
}
