"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { CashAccount, Loss, Repair } from "@/lib/types";
import { fmtMoney, formatDateTime } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, EmptyState, Field } from "@/components/ui";

export default function ReturnsClient({
  shopId,
  losses,
  repairs,
  accounts,
}: {
  shopId: string;
  losses: Loss[];
  repairs: Repair[];
  accounts: CashAccount[];
}) {
  const { t } = useLang();
  const router = useRouter();
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState(0);
  const [repairId, setRepairId] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  async function save() {
    if (!desc.trim() || amount <= 0) return;
    setSaving(true);
    const supabase = createClient();
    const { error: lErr } = await supabase.from("losses").insert({
      shop_id: shopId,
      description: desc.trim(),
      amount,
      related_repair_id: repairId || null,
    });
    if (lErr) {
      setSaving(false);
      alert(t("error_generic"));
      return;
    }
    await supabase.from("transactions").insert({
      shop_id: shopId,
      cash_account_id: accounts[0]?.id ?? null,
      type: "loss",
      amount,
      description: desc.trim(),
      repair_id: repairId || null,
    });
    setSaving(false);
    setDesc("");
    setAmount(0);
    setRepairId("");
    setMsg(t("loss_saved"));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("returns_losses")}</h1>
      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}
      <Card className="space-y-3">
        <Field label={t("loss_desc")}>
          <input value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        <Field label={t("loss_amount")}>
          <input
            type="number"
            min={0}
            value={amount || ""}
            onChange={(e) => setAmount(Number(e.target.value) || 0)}
          />
        </Field>
        <Field label={t("related_repair")}>
          <select value={repairId} onChange={(e) => setRepairId(e.target.value)}>
            <option value="">{t("none")}</option>
            {repairs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.code} — {r.device_type} {r.device_model} ({r.customer_name})
              </option>
            ))}
          </select>
        </Field>
        <Btn className="w-full" onClick={save} disabled={saving}>
          {saving ? t("saving") : t("add_loss")}
        </Btn>
      </Card>

      {losses.length === 0 ? (
        <EmptyState text={t("no_data")} />
      ) : (
        <div className="space-y-2">
          {losses.map((l) => (
            <Card key={l.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0 text-sm">
                <div className="truncate font-bold">{l.description}</div>
                <div className="text-xs text-slate-400">
                  {formatDateTime(l.created_at)}
                </div>
              </div>
              <b className="shrink-0 text-red-400">{fmtMoney(l.amount)}</b>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
