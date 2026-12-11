"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { addDays, businessDateOf, businessToday } from "@/lib/auto-close";
import type { Repair } from "@/lib/types";
import { fmtMoney, formatDate, profitOf, remainingOf } from "@/lib/utils";
import { Btn, Card, EmptyState } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";

export default function LogClient({
  repairs,
  closingTime,
  showPartsCost,
}: {
  repairs: Repair[];
  closingTime: string | null;
  showPartsCost: boolean;
}) {
  const { t, lang } = useLang();

  // السجل متقسم أيام عمل: صيانة اتاخدت بعد منتصف الليل لمحل يقفل
  // 5 الفجر تظهر في يوم امبارح، مثل التقفيل اليومي تمامًا.
  const today = businessToday(closingTime);
  const yesterday = addDays(today, -1);
  const byDay = new Map<string, Repair[]>();
  for (const r of repairs) {
    const d = businessDateOf(r.created_at, closingTime);
    const arr = byDay.get(d) ?? [];
    arr.push(r);
    byDay.set(d, arr);
  }
  const days = [...byDay.keys()].sort((a, b) => b.localeCompare(a));

  function dayLabel(date: string): string {
    const [y, m, d] = date.split("-").map(Number);
    const nice = new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(y, m - 1, d)));
    if (date === today) return `${t("today")} — ${nice}`;
    if (date === yesterday) return `${t("yesterday")} — ${nice}`;
    return nice;
  }

  function countLabel(n: number): string {
    if (lang === "ar") {
      if (n === 1) return "صيانة واحدة";
      if (n === 2) return "صيانتين";
      if (n >= 11) return `${n} صيانة`;
      return `${n} صيانات`;
    }
    return n === 1 ? "1 repair" : `${n} repairs`;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("maintenance_log")}</h1>
      {repairs.length === 0 ? (
        <EmptyState text={t("no_data")} />
      ) : (
        days.map((date) => {
          const dayRepairs = byDay.get(date) ?? [];
          const dayTotal = dayRepairs.reduce(
            (s, r) => s + Number(r.service_price) - Number(r.discount || 0),
            0,
          );
          return (
            <div key={date} className="space-y-2">
              <div className="flex items-baseline justify-between gap-2 px-1 pt-2">
                <h2 className="font-black text-gold">{dayLabel(date)}</h2>
                <div className="shrink-0 text-xs text-slate-400">
                  {countLabel(dayRepairs.length)} • {t("total")}:{" "}
                  {fmtMoney(dayTotal)}
                </div>
              </div>
              {dayRepairs.map((r) => (
                <Card key={r.id} className="space-y-2">
                  <Link
                    href={`/shop/maintenance/${r.id}`}
                    className="flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 text-sm">
                      <div className="truncate font-bold">
                        {r.device_type} {r.device_model} — {r.customer_name}
                      </div>
                      <div className="text-xs text-slate-400" dir="ltr">
                        {r.customer_phone} • {r.code}
                      </div>
                      <div className="text-xs text-slate-400">
                        {formatDate(r.created_at)} • {t("service_price")}:{" "}
                        {fmtMoney(r.service_price)}
                        {showPartsCost && (
                          <>
                            {" "}
                            • {t("profit")}: {fmtMoney(profitOf(r))}
                          </>
                        )}{" "}
                        • {t("remaining")}: {fmtMoney(remainingOf(r))}
                      </div>
                    </div>
                    <StatusBadge status={r.status} />
                  </Link>
                  <div className="flex gap-2">
                    <Btn variant="ghost" href={`/shop/maintenance/${r.id}/edit`}>
                      {t("edit")}
                    </Btn>
                    <Btn variant="dark" href={`/shop/maintenance/${r.id}`}>
                      {t("view_details")}
                    </Btn>
                  </div>
                </Card>
              ))}
            </div>
          );
        })
      )}
    </div>
  );
}
