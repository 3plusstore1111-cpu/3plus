import { listCashAccounts, listSupplierDebts, listTransactions } from "@/lib/data";
import { canSeePartsCost, featureOn, getShopContext, isShopOwner } from "@/lib/shop-context";
import AccountsClient from "./AccountsClient";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  const [accounts, transactions, debts] = await Promise.all([
    listCashAccounts(shop.id),
    listTransactions(shop.id, 200),
    listSupplierDebts(shop.id),
  ]);
  return (
    <AccountsClient
      shopId={shop.id}
      accounts={accounts}
      transactions={transactions}
      debts={debts}
      zeroEnabled={featureOn(shop, "zero_balances") && isShopOwner(profile)}
      showPartsCost={canSeePartsCost(profile)}
    />
  );
}
