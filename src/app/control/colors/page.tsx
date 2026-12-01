import { listShops } from "@/lib/data";
import ColorsClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlColorsPage() {
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  try {
    shops = await listShops();
  } catch {
    shops = [];
  }
  return <ColorsClient shops={shops} />;
}
