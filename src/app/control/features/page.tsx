import { listShops } from "@/lib/data";
import FeaturesClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlFeaturesPage() {
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  try {
    shops = await listShops();
  } catch {
    shops = [];
  }
  return <FeaturesClient shops={shops} />;
}
