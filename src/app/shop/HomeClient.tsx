"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import type { Repair } from "@/lib/types";
import { fmtMoney, formatDate } from "@/lib/utils";
import { Card, EmptyState, StatCard } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";

export default function HomeClient({
  latest,
  newCount,
  readyCount,
  overdueCount,
  hideDashboard,
}: {
  latest: Repair[];
  newCount: number;
  readyCount: number;
  overdueCount: number;
  hideDashboard: boolean;
}) {
  const { t } = useLang();
  return (
    <div className="space-y-4">
      <div className="text-center">
        <div className="text-3xl font-black text-gold">3PLUS</div>
        <div className="mt-1 text-sm text-slate-400">{t("welcome")}</div>
        <div className="mt-1 text-xs font-bold text-emerald-400">
          ● {t("connected")}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {!hideDashboard && (
          <Link href="/shop/dashboard">
            <Card className="flex h-full flex-col items-center justify-center gap-1 py-5 text-center transition hover:border-gold">
              <span className="text-2xl">📊</span>
              <span className="text-sm font-black text-gold">
                {t("dashboard")}
              </span>
            </Card>
          </Link>
        )}
        <Link href="/shop/maintenance/new">
          <Card className="flex h-full flex-col items-center justify-center gap-1 py-5 text-center transition hover:border-gold">
            <span className="text-2xl">🔧</span>
            <span className="text-sm font-black text-gold">
              {t("add_maintenance")}
            </span>
          </Card>
        </Link>
        <Link href="/shop/returns">
          <Card className="flex h-full flex-col items-center justify-center gap-1 border-red-500/60 py-5 text-center transition hover:border-red-400">
            <span className="text-2xl">↩️</span>
            <span className="text-sm font-black text-red-400">
              {t("returns_losses")}
            </span>
          </Card>
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <StatCard label={t("new_repairs")} value={newCount} color="#38bdf8" />
        <StatCard label={t("ready_pickup")} value={readyCount} color="#22c55e" />
        <StatCard label={t("overdue")} value={overdueCount} color="#f97316" />
      </div>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-black text-gold">{t("latest_devices")}</h2>
          <Link
            href="/shop/log"
            className="text-xs font-bold text-gold underline"
          >
            {t("view_all")}
          </Link>
        </div>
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
                    {r.device_type} {r.device_model}
                  </div>
                  <div className="truncate text-xs text-slate-400">
                    {r.customer_name} • {r.customer_phone}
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
