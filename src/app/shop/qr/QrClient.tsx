"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";
import type { Repair } from "@/lib/types";
import { fmtMoney, formatDateTime, remainingOf, trackUrl } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, EmptyState, Field } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";
import QRCode from "@/components/QRCode";

export default function QrClient() {
  const { t } = useLang();
  const [code, setCode] = useState("");
  const [repair, setRepair] = useState<Repair | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  async function search() {
    const c = code.trim().toUpperCase();
    if (!c) return;
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from("repairs")
      .select("*")
      .eq("code", c)
      .maybeSingle();
    setRepair((data as Repair | null) ?? null);
    setSearched(true);
    setLoading(false);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("qr_tracking")}</h1>
      <Card className="space-y-3">
        <Field label={t("enter_code")}>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="3P-XXXXX"
            dir="ltr"
          />
        </Field>
        <Btn className="w-full" onClick={search} disabled={loading}>
          {loading ? t("loading") : t("check_status")}
        </Btn>
      </Card>

      {searched && !repair && <EmptyState text={t("code_not_found")} />}

      {repair && (
        <Card className="space-y-2 text-sm">
          <div className="flex flex-col items-center gap-2">
            <QRCode value={trackUrl(repair.code)} size={150} />
            <div className="text-xs text-slate-400" dir="ltr">{repair.code}</div>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("device_type")}</span>
            <b>{repair.device_type} {repair.device_model}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("customer_name")}</span>
            <b>{repair.customer_name}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("device_status")}</span>
            <StatusBadge status={repair.status} />
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("service_price")}</span>
            <b>{fmtMoney(repair.service_price)}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("remaining")}</span>
            <b>{fmtMoney(remainingOf(repair))}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("received_on")}</span>
            <b>{formatDateTime(repair.created_at)}</b>
          </div>
        </Card>
      )}
    </div>
  );
}
