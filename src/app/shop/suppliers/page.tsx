import { listSuppliers } from "@/lib/data";
import { getShopContext } from "@/lib/shop-context";
import SuppliersClient from "./SuppliersClient";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const suppliers = await listSuppliers(shop.id);
  return (
    <SuppliersClient
      shopId={shop.id}
      suppliers={suppliers}
      // الموردون مفعّلون افتراضيًا لكل محل؛ المالك يستطيع إيقافهم من
      // Control ← إدارة المميزات.
      enabled={shop.features?.suppliers !== false}
    />
  );
}
