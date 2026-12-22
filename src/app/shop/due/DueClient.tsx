"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import type { Repair } from "@/lib/types";
import { fmtMoney, remainingOf, waLink } from "@/lib/utils";
import { Card, EmptyState, StatCard } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";

export default function DueClient({
  repairs,
  shopName,
}: {
  repairs: Repair[];
  shopName: string;
}) {
  const { t } = useLang();
  // المستحق يُحسب على كل صيانة عليها متبقٍّ — حتى لو تم تسليم الجهاز:
  // الجهاز خرج لكن الفلوس لسه مستحقة، وإخفاؤها كان يخفي الدين كله.
  // الملغاة فقط تُستثنى (لا مستحق عليها).
  const due = repairs.filter(
    (r) => r.status !== "cancelled" && r.status !== "returned" && remainingOf(r) > 0,
  );
  const total = due.reduce((s, r) => s + remainingOf(r), 0);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("due_alerts")}</h1>
      <div className="grid grid-cols-2 gap-2">
        <StatCard label={t("due_count")} value={due.length} color="#f97316" />
        <StatCard label={t("total_due")} value={fmtMoney(total)} />
      </div>
      {due.length === 0 ? (
        <EmptyState text={t("no_data")} />
      ) : (
        <div className="space-y-2">
          {due.map((r) => (
            <Card key={r.id} className="space-y-2">
              <Link
                href={`/shop/maintenance/${r.id}`}
                className="flex items-start justify-between gap-2"
              >
                <div className="min-w-0 text-sm">
                  <div className="truncate font-bold">
                    {r.customer_name} — {r.device_type} {r.device_model}
                  </div>
                  <div className="text-xs text-slate-400" dir="ltr">
                    {r.customer_phone} • {r.code}
                  </div>
                </div>
                <div className="shrink-0 text-end">
                  <div className="font-bold text-red-400">
                    {fmtMoney(remainingOf(r))}
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              </Link>
              <a
                href={waLink(
                  r.customer_phone,
                  `${shopName}: ${t("remind_msg")} (${r.device_type} ${r.device_model} — ${t("remaining")}: ${fmtMoney(remainingOf(r))})`,
                )}
                target="_blank"
                rel="noreferrer"
                className="block rounded-xl bg-emerald-600 py-2.5 text-center text-sm font-bold text-white"
              >
                {t("remind_whatsapp")}
              </a>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
