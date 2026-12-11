"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { Btn, Card, EmptyState, Field } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";
import type { RepairStatus } from "@/lib/types";

interface TrackResult {
  code: string;
  device_type: string;
  device_model: string;
  status: RepairStatus;
  shop_name: string;
  created_at: string;
}

export default function TrackClient() {
  const { t } = useLang();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<TrackResult | null>(null);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  async function search(raw?: string) {
    const c = (raw ?? code).trim().toUpperCase();
    if (!c) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/track?code=${encodeURIComponent(c)}`);
      const data = await res.json();
      setResult(res.ok ? (data as TrackResult) : null);
    } catch {
      setResult(null);
    }
    setSearched(true);
    setLoading(false);
  }

  // العميل يصل من مسح الـ QR: الرابط يحمل الكود، فيُبحث تلقائيًا
  // وتظهر الحالة فورًا دون كتابة أي شيء.
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("code");
    if (c) {
      setCode(c.toUpperCase());
      void search(c);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div className="text-center">
        <div className="text-3xl font-black text-gold">3PLUS</div>
        <h1 className="mt-2 text-xl font-black">{t("track_title")}</h1>
        <p className="mt-1 text-sm text-slate-400">{t("track_sub")}</p>
      </div>
      <Card className="space-y-3">
        <Field label={t("enter_code")}>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="3P-XXXXX"
            dir="ltr"
          />
        </Field>
        <Btn className="w-full" onClick={() => search()} disabled={loading}>
          {loading ? t("loading") : t("check_status")}
        </Btn>
      </Card>

      {searched && !result && <EmptyState text={t("code_not_found")} />}

      {result && (
        <Card className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">{t("shop")}</span>
            <b>{result.shop_name}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("device_type")}</span>
            <b>
              {result.device_type} {result.device_model}
            </b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("device_status")}</span>
            <StatusBadge status={result.status} />
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("received_on")}</span>
            <b>{formatDate(result.created_at)}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">{t("repair_code")}</span>
            <b dir="ltr">{result.code}</b>
          </div>
        </Card>
      )}
    </div>
  );
}
