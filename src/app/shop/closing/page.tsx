import { getTodayClosing, listCashAccounts, listClosings, listTransactionsForDate } from "@/lib/data";
import { featureOn, getShopContext } from "@/lib/shop-context";
import { todayISO } from "@/lib/utils";
import ClosingClient from "./ClosingClient";

export const dynamic = "force-dynamic";

export default async function ClosingPage() {
  const { shop } = await getShopContext();
  if (!shop) return null;
  const today = todayISO();
  const [todayClosing, closings, accounts, txs] = await Promise.all([
    getTodayClosing(shop.id, today),
    listClosings(shop.id, 30),
    listCashAccounts(shop.id),
    listTransactionsForDate(shop.id, today),
  ]);
  const prev = closings.find((c) => c.date < today) ?? null;
  const todayTxs = txs;
  const sum = (type: string) =>
    todayTxs.filter((x) => x.type === type).reduce((s, x) => s + Number(x.amount || 0), 0);
  const collected = sum("income");
  const partsCost = sum("parts");
  const labourCost = sum("labour");
  const expenses = sum("expense");
  const losses = sum("loss") + sum("refund");
  const defaultOpening =
    todayClosing?.opening_balance ?? prev?.closing_balance ?? 0;
  return (
    <ClosingClient
      shopId={shop.id}
      date={today}
      todayClosing={todayClosing}
      prevClosing={prev}
      defaultOpening={Number(defaultOpening)}
      collected={collected}
      partsCost={partsCost}
      labourCost={labourCost}
      expenses={expenses}
      losses={losses}
      closings={closings}
      openingEditable={featureOn(shop, "opening_balance")}
      accountsTotal={accounts.reduce((s, a) => s + Number(a.opening_balance || 0), 0)}
    />
  );
}
