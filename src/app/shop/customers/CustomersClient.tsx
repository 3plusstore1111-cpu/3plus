"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import type { Repair } from "@/lib/types";
import { fmtMoney, formatDate, remainingOf } from "@/lib/utils";
import { Btn, Card, EmptyState } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";

interface CustomerGroup {
  key: string;
  name: string;
  phone: string;
  repairs: Repair[];
  totalPaid: number;
  totalRemaining: number;
}

export default function CustomersClient({
  repairs,
  enabled,
}: {
  repairs: Repair[];
  enabled: boolean;
}) {
  const { t } = useLang();
  const [search, setSearch] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);

  if (!enabled) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-black text-gold">{t("customer_log")}</h1>
        <EmptyState text={t("feature_disabled")} />
      </div>
    );
  }

  const groups = useMemo<CustomerGroup[]>(() => {
    const map = new Map<string, CustomerGroup>();
    for (const r of repairs) {
      const key = (r.customer_phone || r.customer_name || "?").trim();
      const g = map.get(key) ?? {
        key,
        name: r.customer_name,
        phone: r.customer_phone,
        repairs: [],
        totalPaid: 0,
        totalRemaining: 0,
      };
      g.repairs.push(r);
      g.totalPaid += Number(r.deposit || 0);
      if (r.status !== "delivered" && r.status !== "cancelled") {
        g.totalRemaining += remainingOf(r);
      }
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => b.repairs.length - a.repairs.length);
  }, [repairs]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return groups;
    return groups.filter((g) => {
      const hay = [g.name, g.phone, ...g.repairs.map((r) => `${r.device_type} ${r.device_model}`)]
        .join(" ")
        .toLowerCase();
      return hay.includes(s);
    });
  }, [groups, search]);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("customer_log")}</h1>
      <Btn href="/shop/customers/broadcast" className="w-full">
        {t("broadcast")} — {t("broadcast_desc")}
      </Btn>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t("search_placeholder")}
        className="w-full"
      />
      {search.trim() !== "" && filtered.length === 0 && (
        <EmptyState text={t("no_customer_found")} />
      )}
      {search.trim() === "" && filtered.length === 0 && (
        <EmptyState text={t("no_data")} />
      )}
      <div className="space-y-2">
        {filtered.map((g) => (
          <Card key={g.key}>
            <button
              type="button"
              className="w-full text-start"
              onClick={() => setOpenKey(openKey === g.key ? null : g.key)}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-black">{g.name}</div>
                  <div className="text-xs text-slate-400" dir="ltr">{g.phone}</div>
                </div>
                <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs font-bold text-gold">
                  {g.repairs.length}
                </span>
              </div>
              <div className="mt-1 flex justify-between text-xs text-slate-400">
                <span>
                  {t("total_paid")}: <b className="text-emerald-400">{fmtMoney(g.totalPaid)}</b>
                </span>
                <span>
                  {t("total_remaining")}: <b className="text-red-400">{fmtMoney(g.totalRemaining)}</b>
                </span>
              </div>
            </button>
            {openKey === g.key && (
              <div className="mt-3 space-y-2 border-t border-line pt-3">
                <div className="text-sm font-bold text-gold">{t("history")}</div>
                {g.repairs.map((r) => (
                  <Link
                    key={r.id}
                    href={`/shop/maintenance/${r.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-navy2 p-2 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold">
                        {r.device_type} {r.device_model}
                      </div>
                      <div className="text-xs text-slate-400">
                        {formatDate(r.created_at)} • {r.code} •{" "}
                        {t("deposit")}: {fmtMoney(r.deposit)} • {t("remaining")}:{" "}
                        {fmtMoney(remainingOf(r))}
                      </div>
                    </div>
                    <StatusBadge status={r.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
