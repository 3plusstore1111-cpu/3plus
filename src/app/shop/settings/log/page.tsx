import { listActivityLog } from "@/lib/data";
import { featureOn, getShopContext } from "@/lib/shop-context";
import StaffLogClient from "./StaffLogClient";

export const dynamic = "force-dynamic";

export default async function StaffLogPage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const log = await listActivityLog(shop.id, 100);
  return (
    <StaffLogClient log={log} enabled={featureOn(shop, "staff_log")} />
  );
}
