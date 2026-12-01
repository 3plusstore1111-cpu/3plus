"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";
import type { ActivityLog, Profile, Shop } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Card, EmptyState, Field } from "@/components/ui";

export default function LogClient({
  logs,
  shops,
  profiles,
}: {
  logs: ActivityLog[];
  shops: Shop[];
  profiles: Profile[];
}) {
  const { t } = useLang();
  const [shopFilter, setShopFilter] = useState("all");

  const userName = (id: string | null) => {
    if (!id) return t("unknown_user");
    const p = profiles.find((x) => x.id === id);
    return p?.full_name || p?.email || t("unknown_user");
  };
  const shopName = (id: string | null) => {
    if (!id) return "—";
    return shops.find((s) => s.id === id)?.name ?? t("unknown_shop");
  };

  const filtered =
    shopFilter === "all" ? logs : logs.filter((l) => l.shop_id === shopFilter);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("staff_log_control")}</h1>

      <Card>
        <Field label={t("filter_by_shop")}>
          <select value={shopFilter} onChange={(e) => setShopFilter(e.target.value)}>
            <option value="all">{t("all_shops")}</option>
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState text={t("no_activity")} />
      ) : (
        <div className="space-y-3">
          {filtered.map((l) => (
            <Card key={l.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-100">{l.action}</div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {userName(l.user_id)} · {shopName(l.shop_id)}
                  </div>
                  {l.details && (
                    <div className="mt-1 text-sm text-slate-300">{l.details}</div>
                  )}
                </div>
                <div className="shrink-0 text-xs text-slate-400">
                  {formatDateTime(l.created_at)}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
