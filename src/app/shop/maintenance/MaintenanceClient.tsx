"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { Repair, RepairStatus } from "@/lib/types";
import { fmtMoney, remainingOf, STATUS_LABELS } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, EmptyState, Field } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";

const ALL_STATUSES: RepairStatus[] = [
  "new",
  "in_progress",
  "ready",
  "delivered",
  "cancelled",
];

export default function MaintenanceClient({
  repairs,
  shopId,
}: {
  repairs: Repair[];
  shopId: string;
}) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const [list, setStatusOptimistic] = useOptimistic(
    repairs,
    (state: Repair[], patch: { id: string; status: RepairStatus }) =>
      state.map((r) =>
        r.id === patch.id ? { ...r, status: patch.status } : r,
      ),
  );

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return list.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (!s) return true;
      return [r.customer_name, r.customer_phone, r.device_type, r.device_model, r.code]
        .join(" ")
        .toLowerCase()
        .includes(s);
    });
  }, [list, search, statusFilter]);

  async function changeStatus(id: string, status: RepairStatus) {
    startTransition(() => setStatusOptimistic({ id, status }));
    const supabase = createClient();
    const { error } = await supabase
      .from("repairs")
      .update({ status })
      .eq("id", id)
      .eq("shop_id", shopId);
    if (error) alert(t("error_generic"));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-gold">{t("nav_maintenance")}</h1>
        <Btn href="/shop/maintenance/new">+ {t("add_maintenance")}</Btn>
      </div>

      <div className="flex gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("search_repairs_ph")}
          className="flex-1"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-36"
        >
          <option value="">{t("all")}</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {lang === "ar" ? STATUS_LABELS[s].ar : STATUS_LABELS[s].en}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState text={t("no_data")} />
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => (
            <Card key={r.id} className="space-y-2">
              <Link
                href={`/shop/maintenance/${r.id}`}
                className="flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold">
                    {r.device_type} {r.device_model} — {r.customer_name}
                  </div>
                  <div className="text-xs text-slate-400" dir="ltr">
                    {r.customer_phone} • {r.code}
                  </div>
                  <div className="text-xs text-slate-400">
                    {fmtMoney(r.service_price)} • {t("remaining")}:{" "}
                    {fmtMoney(remainingOf(r))}
                  </div>
                </div>
                <StatusBadge status={r.status} />
              </Link>
              <div className="flex items-center gap-2">
                <Field label={t("change_status")}>
                  <select
                    value={r.status}
                    onChange={(e) =>
                      changeStatus(r.id, e.target.value as RepairStatus)
                    }
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {lang === "ar" ? STATUS_LABELS[s].ar : STATUS_LABELS[s].en}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
