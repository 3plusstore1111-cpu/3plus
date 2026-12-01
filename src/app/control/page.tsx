import { listShops, listSubscriptions } from "@/lib/data";
import DashboardClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlDashboardPage() {
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  let subs: Awaited<ReturnType<typeof listSubscriptions>> = [];
  try {
    [shops, subs] = await Promise.all([listShops(), listSubscriptions()]);
  } catch {
    shops = [];
    subs = [];
  }
  return <DashboardClient shops={shops} subs={subs} />;
}
