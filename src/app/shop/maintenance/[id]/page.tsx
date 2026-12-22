import { createClient } from "@/lib/supabase/server";
import {
  getRepair,
  listCashAccounts,
  listInventory,
  listRepairParts,
  listSuppliers,
} from "@/lib/data";
import { canSeePartsCost, featureOn, getShopContext, isShopOwner } from "@/lib/shop-context";
import RepairDetailClient from "./RepairDetailClient";

export const dynamic = "force-dynamic";

export default async function RepairDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const repair = await getRepair(shop.id, id);
  if (!repair) return null;
  const [parts, accounts, inventory, suppliers] = await Promise.all([
    listRepairParts(id),
    listCashAccounts(shop.id),
    featureOn(shop, "inventory") ? listInventory(shop.id) : Promise.resolve([]),
    listSuppliers(shop.id),
  ]);
  // دفع التكلفة مرة واحدة فقط: نستنتجها من وجود حركة parts/labour مرتبطة بالصيانة
  const supabase = await createClient();
  const { data: txs } = await supabase
    .from("transactions")
    .select("type")
    .eq("shop_id", shop.id)
    .eq("repair_id", id)
    .in("type", ["parts", "labour"]);
  const partsPaid = (txs ?? []).some((x) => x.type === "parts");
  const labourPaid = (txs ?? []).some((x) => x.type === "labour");
  return (
    <RepairDetailClient
      shop={shop}
      repair={repair}
      parts={parts}
      accounts={accounts}
      inventory={inventory}
      suppliers={suppliers}
      partsPaid={partsPaid}
      labourPaid={labourPaid}
      receiptsEnabled={featureOn(shop, "receipts")}
      qrEnabled={featureOn(shop, "qr_tracking")}
      inventoryEnabled={featureOn(shop, "inventory")}
      autoWhatsapp={featureOn(shop, "auto_whatsapp")}
      showPartsCost={canSeePartsCost(profile)}
      canManage={isShopOwner(profile)}
    />
  );
}
