"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import type { Repair } from "@/lib/types";
import type { ShopStats } from "@/lib/data";
import { fmtMoney, formatDate } from "@/lib/utils";
import { Card, EmptyState, StatCard } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";

export default function DashboardClient({
  stats,
  latest,
  hidden,
}: {
  stats: ShopStats;
  latest: Repair[];
  hidden: boolean;
}) {
  const { t } = useLang();
  if (hidden) {
    return (
      <Card>
        <EmptyState text={t("feature_disabled")} />
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("dashboard")}</h1>
      <div className="grid grid-cols-2 gap-2">
        <StatCard label={t("total_repairs")} value={stats.totalRepairs} />
        <StatCard
          label={t("devices_in_shop")}
          value={stats.inShop}
          color="#38bdf8"
        />
        <StatCard
          label={t("ready_pickup")}
          value={stats.ready}
          color="#22c55e"
        />
        <StatCard
          label={t("collected_total")}
          value={fmtMoney(stats.collected)}
          color="#22c55e"
        />
        <StatCard
          label={t("total_due")}
          value={fmtMoney(stats.dueTotal)}
          color="#f97316"
        />
        <StatCard
          label={t("total_profit")}
          value={fmtMoney(stats.totalProfit)}
          color="#f3c545"
        />
      </div>
      <Card>
        <h2 className="mb-3 font-black text-gold">{t("latest_devices")}</h2>
        {latest.length === 0 ? (
          <EmptyState text={t("no_data")} />
        ) : (
          <div className="space-y-2">
            {latest.map((r) => (
              <Link
                key={r.id}
                href={`/shop/maintenance/${r.id}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-navy2 p-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">
                    {r.device_type} {r.device_model} — {r.customer_name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatDate(r.created_at)} • {fmtMoney(r.service_price)}
                  </div>
                </div>
                <StatusBadge status={r.status} />
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
