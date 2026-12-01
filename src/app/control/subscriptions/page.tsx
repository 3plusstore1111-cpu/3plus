import { listShops, listSubscriptions } from "@/lib/data";
import SubscriptionsClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlSubscriptionsPage() {
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  let subs: Awaited<ReturnType<typeof listSubscriptions>> = [];
  try {
    [shops, subs] = await Promise.all([listShops(), listSubscriptions()]);
  } catch {
    shops = [];
    subs = [];
  }
  return <SubscriptionsClient shops={shops} subs={subs} />;
}
