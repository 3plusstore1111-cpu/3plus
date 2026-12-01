"use client";

import { useLang } from "@/lib/i18n";
import type { ActivityLog } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Card, EmptyState } from "@/components/ui";

export default function StaffLogClient({
  log,
  enabled,
}: {
  log: ActivityLog[];
  enabled: boolean;
}) {
  const { t } = useLang();
  if (!enabled) {
    return (
      <Card>
        <EmptyState text={t("feature_disabled")} />
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("staff_log")}</h1>
      {log.length === 0 ? (
        <EmptyState text={t("no_data")} />
      ) : (
        <div className="space-y-2">
          {log.map((e) => (
            <Card key={e.id} className="space-y-1 text-sm">
              <div className="flex items-center justify-between gap-2">
                <b>{e.action}</b>
                <span className="text-[11px] text-slate-500">
                  {formatDateTime(e.created_at)}
                </span>
              </div>
              {e.details && <div className="text-slate-300">{e.details}</div>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
