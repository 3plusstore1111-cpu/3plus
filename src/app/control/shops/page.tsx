import { listShops } from "@/lib/data";
import ShopsClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlShopsPage() {
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  try {
    shops = await listShops();
  } catch {
    shops = [];
  }
  return <ShopsClient shops={shops} />;
}
