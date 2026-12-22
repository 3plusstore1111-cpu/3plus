import {
  listCashAccounts,
  listSupplierDebts,
  listSupplierPayments,
  listSuppliers,
} from "@/lib/data";
import { canSeePartsCost, getShopContext } from "@/lib/shop-context";
import SuppliersClient from "./SuppliersClient";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const [suppliers, debts, payments, accounts] = await Promise.all([
    listSuppliers(shop.id),
    listSupplierDebts(shop.id),
    listSupplierPayments(shop.id),
    listCashAccounts(shop.id),
  ]);
  return (
    <SuppliersClient
      shopId={shop.id}
      suppliers={suppliers}
      debts={debts}
      payments={payments}
      accounts={accounts}
      // الموردون مفعّلون افتراضيًا لكل محل؛ المالك يستطيع إيقافهم من
      // Control ← إدارة المميزات.
      enabled={shop.features?.suppliers !== false}
      showAmounts={canSeePartsCost(profile)}
    />
  );
}
