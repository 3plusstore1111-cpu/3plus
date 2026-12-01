"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import type { Shop, Subscription } from "@/lib/types";
import { daysLeft, formatDate } from "@/lib/utils";
import { Badge, Card, EmptyState, StatCard } from "@/components/ui";

export default function DashboardClient({
  shops,
  subs,
}: {
  shops: Shop[];
  subs: Subscription[];
}) {
  const { t } = useLang();

  const active = shops.filter((s) => s.is_active).length;
  const suspended = shops.filter((s) => !s.is_active).length;
  const expired = shops.filter((s) => {
    const left = daysLeft(s.subscription_end_date);
    return s.subscription_status === "expired" || (left !== null && left < 0);
  }).length;
  const expiringSoon = shops.filter((s) => {
    const left = daysLeft(s.subscription_end_date);
    return left !== null && left >= 0 && left <= 30;
  }).length;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("owner_dashboard")}</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label={t("shops_count")} value={shops.length} />
        <StatCard label={t("active_shops")} value={active} color="#22c55e" />
        <StatCard label={t("suspended_shops")} value={suspended} color="#ef4444" />
        <StatCard label={t("subscriptions_summary")} value={subs.length} />
      </div>

      <Card>
        <h2 className="mb-3 font-black text-slate-100">
          {t("subscriptions_summary")}
        </h2>
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge color="#22c55e">
            {t("active")}: {shops.length - expired}
          </Badge>
          <Badge color="#f3c545">
            {t("expiring_soon")}: {expiringSoon}
          </Badge>
          <Badge color="#ef4444">
            {t("expired_subs")}: {expired}
          </Badge>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          {t("subscription_locked_note")}
        </p>
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-black text-slate-100">{t("latest_shops")}</h2>
          <Link href="/control/shops" className="text-sm font-bold text-gold">
            {t("manage_shops")}
          </Link>
        </div>
        {shops.length === 0 ? (
          <EmptyState text={t("no_shops")} />
        ) : (
          <ul className="divide-y divide-line">
            {shops.slice(0, 5).map((s) => {
              const left = daysLeft(s.subscription_end_date);
              const isExpired =
                s.subscription_status === "expired" || (left !== null && left < 0);
              return (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <div className="font-bold text-slate-100">{s.name}</div>
                    <div className="text-xs text-slate-400">
                      {s.phone ?? ""} · {t("subscription_end")}{" "}
                      {s.subscription_end_date
                        ? formatDate(s.subscription_end_date)
                        : t("not_set")}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {isExpired ? (
                      <Badge color="#ef4444">{t("expired")}</Badge>
                    ) : left !== null && left <= 30 ? (
                      <Badge color="#f3c545">
                        {t("days_left")} {left}
                      </Badge>
                    ) : null}
                    <Badge color={s.is_active ? "#22c55e" : "#ef4444"}>
                      {s.is_active ? t("active") : t("suspended")}
                    </Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
