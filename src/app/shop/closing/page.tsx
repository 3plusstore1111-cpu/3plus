import { businessToday, openingForToday } from "@/lib/auto-close";
import { getTodayClosing, listCashAccounts, listClosings, listTransactions, listTransactionsForBusinessDate } from "@/lib/data";
import { canSeePartsCost, featureOn, getShopContext } from "@/lib/shop-context";
import ClosingClient from "./ClosingClient";

export const dynamic = "force-dynamic";

export default async function ClosingPage() {
  const { profile, shop } = await getShopContext();
  if (!shop) return null;
  // يوم عمل المحل: ينتهي عند موعد التقفيل (5 الفجر مثلًا)، فشغل
  // ما بعد منتصف الليل يُحسب في اليوم السابق، وبعد الموعد يبدأ
  // يوم جديد بمقبوضات صفر — مثل التقفيل التلقائي تمامًا.
  const today = businessToday(shop.closing_time);
  const [todayClosing, closings, accounts, txs, recentTxs] = await Promise.all([
    getTodayClosing(shop.id, today),
    listClosings(shop.id, 30),
    listCashAccounts(shop.id),
    listTransactionsForBusinessDate(shop.id, today, shop.closing_time),
    // حركات حديثة لحساب الافتتاحي شاملًا أيامًا مضت ولم تُقفَّل بعد
    listTransactions(shop.id, 1000),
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
  // الافتتاحي: المحفوظ إن كان اليوم مقفلًا (قد يكون تعديلًا يدويًا)،
  // وإلا رصيد آخر تقفيل + صافي أيام مضت ولم تُقفَّل بعد — فلا يظهر
  // صفرًا أبدًا لمجرد أن تقفيل امبارح لم يُكتب بعد.
  const defaultOpening =
    todayClosing?.opening_balance ??
    openingForToday(closings, recentTxs, today, shop.closing_time);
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
      showPartsCost={canSeePartsCost(profile)}
      accountsTotal={accounts.reduce((s, a) => s + Number(a.opening_balance || 0), 0)}
    />
  );
}
