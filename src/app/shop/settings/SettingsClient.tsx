"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { Shop } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, Field } from "@/components/ui";

interface ExportRepair {
  code: string;
  device_type: string;
  device_model: string;
  customer_name: string;
  customer_phone: string;
  status: string;
  service_price: number;
  parts_cost: number;
  labour_cost: number;
  deposit: number;
  created_at: string;
}

const MAX_LOGO_BYTES = 300 * 1024;

export default function SettingsClient({
  shop,
  isOwner,
  receiptsEnabled,
  closingTimeEnabled,
  staffLogEnabled,
  exportEnabled,
  showPartsCost,
  repairs,
}: {
  shop: Shop;
  isOwner: boolean;
  receiptsEnabled: boolean;
  closingTimeEnabled: boolean;
  staffLogEnabled: boolean;
  exportEnabled: boolean;
  showPartsCost: boolean;
  repairs: ExportRepair[];
}) {
  const { t } = useLang();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(shop.name);
  const [phone, setPhone] = useState(shop.phone ?? "");
  const [address, setAddress] = useState(shop.address ?? "");
  const [workdayStart, setWorkdayStart] = useState(shop.workday_start ?? "");
  const [closingTime, setClosingTime] = useState(shop.closing_time ?? "");
  const [receiptsOn, setReceiptsOn] = useState(receiptsEnabled);
  const [receiptName, setReceiptName] = useState(shop.receipt_name ?? shop.name);
  const [logoUrl, setLogoUrl] = useState<string | null>(shop.logo_url);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [resetArmed, setResetArmed] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function saveSettings() {
    setErr("");
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("shops")
      .update({
        name: name.trim(),
        phone: phone.trim() || null,
        address: address.trim() || null,
        workday_start: workdayStart || null,
        closing_time: closingTime || null,
        receipt_name: receiptName.trim() || null,
        logo_url: logoUrl,
        features: { ...shop.features, receipts: receiptsOn },
      })
      .eq("id", shop.id);
    setSaving(false);
    if (error) {
      setErr(t("error_generic"));
      return;
    }
    setMsg(t("saved"));
    router.refresh();
  }

  function onLogoFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) {
      setErr(t("logo_too_big"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoUrl(String(reader.result));
      setErr("");
    };
    reader.readAsDataURL(file);
  }

  async function changePassword() {
    setErr("");
    if (newPassword.length < 6) {
      setErr(t("error_generic"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr(t("password_mismatch"));
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setErr(t("error_generic"));
      return;
    }
    setNewPassword("");
    setConfirmPassword("");
    setMsg(t("password_updated"));
  }

  function exportCsv() {
    const cols = showPartsCost
      ? "code,device_type,device_model,customer_name,customer_phone,status,service_price,parts_cost,labour_cost,deposit,created_at"
      : "code,device_type,device_model,customer_name,customer_phone,status,service_price,labour_cost,deposit,created_at";
    const header = cols;
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = repairs.map((r) =>
      (showPartsCost
        ? [r.code, r.device_type, r.device_model, r.customer_name, r.customer_phone, r.status, r.service_price, r.parts_cost, r.labour_cost, r.deposit, r.created_at]
        : [r.code, r.device_type, r.device_model, r.customer_name, r.customer_phone, r.status, r.service_price, r.labour_cost, r.deposit, r.created_at])
        .map(esc)
        .join(","),
    );
    const blob = new Blob([["\uFEFF", header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `3plus-repairs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function fullReset() {
    if (!resetArmed) {
      setResetArmed(true);
      return;
    }
    if (!window.confirm(t("full_reset_warn"))) return;
    setResetting(true);
    const res = await fetch("/api/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId: shop.id }),
    });
    setResetting(false);
    if (!res.ok) {
      setErr(t("error_generic"));
      return;
    }
    setResetArmed(false);
    setMsg(t("reset_done"));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("shop_settings")}</h1>
      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-300">
          {err}
        </div>
      )}

      <Card className="space-y-3">
        <Field label={t("shop_name")}>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t("shop_phone")}>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" />
        </Field>
        <Field label={t("shop_address")}>
          <input value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Field label={t("workday_start")}>
          <input
            type="time"
            value={workdayStart}
            onChange={(e) => setWorkdayStart(e.target.value)}
            dir="ltr"
          />
        </Field>
        {closingTimeEnabled && (
          <Field label={t("closing_time")}>
            <input
              type="time"
              value={closingTime}
              onChange={(e) => setClosingTime(e.target.value)}
              dir="ltr"
            />
          </Field>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-black text-gold">{t("receipt_settings")}</h2>
        <label className="flex items-center justify-between gap-2 text-sm font-bold">
          <span className="min-w-0">{t("receipt_printing")}</span>
          <input
            type="checkbox"
            checked={receiptsOn}
            onChange={(e) => setReceiptsOn(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-[#f3c545]"
          />
        </label>
      </Card>

      {receiptsOn && (
        <Card className="space-y-3">
          <h2 className="font-black text-gold">{t("receipt_identity")}</h2>
          <Field label={t("receipt_name")}>
            <input value={receiptName} onChange={(e) => setReceiptName(e.target.value)} />
          </Field>
          <div>
            <div className="mb-1 text-sm font-semibold text-slate-300">{t("shop_logo")}</div>
            {logoUrl ? (
              <div className="flex items-center gap-3">
                {/* معاينة على أبيض كما سيظهر في الإيصال، بلا قص دائري */}
                <div className="shrink-0 rounded-xl bg-white px-3 py-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoUrl} alt={t("shop_logo")} className="h-16 w-auto max-w-[140px] object-contain" />
                </div>
                <Btn variant="ghost" onClick={() => setLogoUrl(null)}>
                  {t("remove_logo")}
                </Btn>
              </div>
            ) : (
              <Btn variant="ghost" onClick={() => fileRef.current?.click()}>
                {t("upload_logo")}
              </Btn>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onLogoFile(e.target.files?.[0])}
            />
          </div>
        </Card>
      )}

      <Btn className="w-full" onClick={saveSettings} disabled={saving}>
        {saving ? t("saving") : t("save_settings")}
      </Btn>

      <Card className="space-y-3">
        <h2 className="font-black text-gold">{t("change_password")}</h2>
        <Field label={t("new_password")}>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            dir="ltr"
          />
        </Field>
        <Field label={t("confirm_password")}>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            dir="ltr"
          />
        </Field>
        <Btn variant="ghost" className="w-full" onClick={changePassword}>
          {t("change_password")}
        </Btn>
      </Card>

      {staffLogEnabled && (
        <Card className="flex items-center justify-between gap-2">
          <span className="min-w-0 font-bold">{t("staff_log")}</span>
          <Link href="/shop/settings/log" className="shrink-0 font-bold text-gold underline">
            {t("open_log")}
          </Link>
        </Card>
      )}

      {exportEnabled && (
        <Card className="flex items-center justify-between gap-2">
          <span className="min-w-0 font-bold">{t("export_reports")}</span>
          <Btn variant="ghost" onClick={exportCsv} className="shrink-0">
            {t("export_csv")}
          </Btn>
        </Card>
      )}

      {isOwner && (
        <Card className="space-y-2 border-red-500/60">
          <h2 className="font-black text-red-400">{t("full_reset")}</h2>
          <p className="text-xs text-slate-400">{t("full_reset_warn")}</p>
          <Btn
            variant="danger"
            className="w-full"
            onClick={fullReset}
            disabled={resetting}
          >
            {resetting
              ? t("resetting")
              : resetArmed
                ? t("reset_step1")
                : t("full_reset")}
          </Btn>
        </Card>
      )}
    </div>
  );
}
