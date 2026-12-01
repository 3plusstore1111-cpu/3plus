"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import type { Repair } from "@/lib/types";
import { fmtMoney, formatDate, profitOf, remainingOf } from "@/lib/utils";
import { Btn, Card, EmptyState } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";

export default function LogClient({ repairs }: { repairs: Repair[] }) {
  const { t } = useLang();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("maintenance_log")}</h1>
      {repairs.length === 0 ? (
        <EmptyState text={t("no_data")} />
      ) : (
        <div className="space-y-2">
          {repairs.map((r) => (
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
                    {fmtMoney(r.service_price)} • {t("profit")}:{" "}
                    {fmtMoney(profitOf(r))} • {t("remaining")}:{" "}
                    {fmtMoney(remainingOf(r))}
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
      )}
    </div>
  );
}
