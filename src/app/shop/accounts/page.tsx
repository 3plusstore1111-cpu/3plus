import { listCashAccounts, listTransactions } from "@/lib/data";
import { featureOn, getShopContext, isShopOwner } from "@/lib/shop-context";
import AccountsClient from "./AccountsClient";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const [accounts, transactions] = await Promise.all([
    listCashAccounts(shop.id),
    listTransactions(shop.id, 200),
  ]);
  return (
    <AccountsClient
      shopId={shop.id}
      accounts={accounts}
      transactions={transactions}
      zeroEnabled={featureOn(shop, "zero_balances") && isShopOwner(profile)}
    />
  );
}
