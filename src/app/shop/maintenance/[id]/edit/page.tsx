import { getRepair, listCashAccounts, listSuppliers } from "@/lib/data";
import { canSeePartsCost, getShopContext } from "@/lib/shop-context";
import EditRepairClient from "./EditRepairClient";

export const dynamic = "force-dynamic";

export default async function EditRepairPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const repair = await getRepair(shop.id, id);
  if (!repair) return null;
  const accounts = await listCashAccounts(shop.id);
  const suppliers = await listSuppliers(shop.id);
  return <EditRepairClient shopId={shop.id} repair={repair} accounts={accounts} suppliers={suppliers} showPartsCost={canSeePartsCost(profile)} />;
}
