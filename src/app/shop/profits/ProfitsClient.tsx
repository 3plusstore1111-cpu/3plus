"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { businessDateOf, businessToday } from "@/lib/auto-close";
import type { Closing, Repair } from "@/lib/types";
import { fmtMoney, formatDate, profitOf } from "@/lib/utils";
import { Card, EmptyState, Field, StatCard } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";

export default function ProfitsClient({
  repairs,
  closings,
  parts,
  commissions,
  closingTime,
  hidden,
  advancedEnabled,
  analyticsEnabled,
}: {
  repairs: Repair[];
  closings: Closing[];
  parts: { name: string; qty: number; repair_id: string }[];
  commissions: { amount: number; created_at: string }[];
  closingTime: string | null;
  hidden: boolean;
  advancedEnabled: boolean;
  analyticsEnabled: boolean;
}) {
  const { t } = useLang();
  // الشهر حسب يوم عمل المحل: صيانة اتاخدت 2 الفجر أول الشهر
  // لمحل يقفل 5 الفجر تُحسب في الشهر السابق، مثل التقفيل اليومي.
  const defaultMonth = businessToday(closingTime).slice(0, 7);
  const [month, setMonth] = useState(defaultMonth);

  const monthRepairs = useMemo(
    () =>
      repairs.filter(
        (r) =>
          businessDateOf(r.created_at, closingTime).slice(0, 7) === month &&
          r.status !== "cancelled" && r.status !== "returned",
      ),
    [repairs, month, closingTime],
  );
  const monthClosings = useMemo(
    () => closings.filter((c) => c.date.slice(0, 7) === month),
    [closings, month],
  );

  const revenue = monthRepairs.reduce(
    (s, r) => s + Number(r.service_price) - Number(r.discount || 0),
    0,
  );
  const costs = monthRepairs.reduce(
    (s, r) => s + Number(r.parts_cost) + Number(r.labour_cost),
    0,
  );
  const monthCommissions = commissions
    .filter(
      (c) => businessDateOf(c.created_at, closingTime).slice(0, 7) === month,
    )
    .reduce((s, c) => s + Number(c.amount || 0), 0);
  const profit =
    monthRepairs.reduce((s, r) => s + profitOf(r), 0) - monthCommissions;
  const closingsProfit = monthClosings.reduce((s, c) => s + Number(c.net_profit), 0);
  const delivered = monthRepairs.filter((r) => r.status === "delivered").length;
  const avgProfit =
    monthRepairs.length > 0 ? profit / monthRepairs.length : 0;

  const analytics = useMemo(() => {
    if (!analyticsEnabled) return null;
    const deviceCount = new Map<string, number>();
    for (const r of repairs) {
      const k = `${r.device_type} ${r.device_model}`.trim();
      deviceCount.set(k, (deviceCount.get(k) ?? 0) + 1);
    }
    const partCount = new Map<string, number>();
    for (const p of parts) {
      partCount.set(p.name, (partCount.get(p.name) ?? 0) + Number(p.qty));
    }
    const topDevice = [...deviceCount.entries()].sort((a, b) => b[1] - a[1])[0];
    const topPart = [...partCount.entries()].sort((a, b) => b[1] - a[1])[0];
    const topProfit = [...repairs]
      .filter((r) => r.status !== "cancelled" && r.status !== "returned")
      .sort((a, b) => profitOf(b) - profitOf(a))[0];
    return { topDevice, topPart, topProfit };
  }, [repairs, parts, analyticsEnabled]);

  if (hidden) {
    return (
      <Card>
        <EmptyState text={t("feature_disabled")} />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("monthly_profits")}</h1>
      <Field label={t("month")}>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </Field>

      <div className="grid grid-cols-2 gap-2">
        <StatCard label={t("revenue")} value={fmtMoney(revenue)} color="#22c55e" />
        <StatCard label={t("total_costs")} value={fmtMoney(costs)} color="#f97316" />
        <StatCard label={t("total_profit")} value={fmtMoney(profit)} />
        {monthCommissions > 0 && (
          <StatCard
            label={t("staff_accounting")}
            value={fmtMoney(monthCommissions)}
            color="#f59e0b"
          />
        )}
        <StatCard
          label={t("repairs_in_month")}
          value={monthRepairs.length}
          color="#38bdf8"
        />
      </div>

      {advancedEnabled && (
        <Card className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">{t("avg_profit")}</span>
            <b>{fmtMoney(avgProfit)}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("delivered_count")}</span>
            <b>{delivered}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("net_profit")} ({t("daily_closing")})</span>
            <b className="text-gold">{fmtMoney(closingsProfit)}</b>
          </div>
        </Card>
      )}

      {analyticsEnabled && analytics && (
        <Card className="space-y-2">
          <h2 className="font-black text-gold">{t("top_devices_parts")}</h2>
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">{t("most_devices")}</span>
            <b>
              {analytics.topDevice
                ? `${analytics.topDevice[0]} (${analytics.topDevice[1]})`
                : "—"}
            </b>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">{t("most_parts")}</span>
            <b>
              {analytics.topPart
                ? `${analytics.topPart[0]} (${analytics.topPart[1]})`
                : "—"}
            </b>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">{t("most_profitable")}</span>
            <b>
              {analytics.topProfit
                ? `${analytics.topProfit.device_type} ${analytics.topProfit.device_model} — ${fmtMoney(profitOf(analytics.topProfit))}`
                : "—"}
            </b>
          </div>
        </Card>
      )}

      <Card>
        <h2 className="mb-3 font-black text-gold">{t("repairs_in_month")}</h2>
        {monthRepairs.length === 0 ? (
          <EmptyState text={t("no_data")} />
        ) : (
          <div className="space-y-2">
            {monthRepairs.map((r) => (
              <Link
                key={r.id}
                href={`/shop/maintenance/${r.id}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-navy2 p-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold">
                    {r.device_type} {r.device_model} — {r.customer_name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatDate(r.created_at)}
                  </div>
                </div>
                <div className="shrink-0 text-end">
                  <div className="font-bold text-gold">{fmtMoney(profitOf(r))}</div>
                  <StatusBadge status={r.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
