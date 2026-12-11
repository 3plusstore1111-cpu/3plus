"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { Closing } from "@/lib/types";
import { fmtMoney, formatDate } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, Field, Modal } from "@/components/ui";

export default function ClosingClient({
  shopId,
  date,
  todayClosing,
  prevClosing,
  defaultOpening,
  collected,
  partsCost,
  labourCost,
  expenses,
  losses,
  closings,
  openingEditable,
  accountsTotal,
  showPartsCost,
}: {
  shopId: string;
  date: string;
  todayClosing: Closing | null;
  prevClosing: Closing | null;
  defaultOpening: number;
  collected: number;
  partsCost: number;
  labourCost: number;
  expenses: number;
  losses: number;
  closings: Closing[];
  openingEditable: boolean;
  accountsTotal: number;
  showPartsCost: boolean;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [opening, setOpening] = useState(
    todayClosing ? Number(todayClosing.opening_balance) : defaultOpening,
  );
  const [editOpen, setEditOpen] = useState(false);
  const [newOpening, setNewOpening] = useState(opening);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const netProfit = collected - partsCost - labourCost - expenses - losses;
  const closingBalance = opening + collected - partsCost - labourCost - expenses - losses;
  const rolledOver = !todayClosing && !!prevClosing;

  /** احفظ سجل تقفيل اليوم برصيد افتتاحي معين — يُستدعى من زر التقفيل
   *  ومن زر حفظ تعديل الرصيد الافتتاحي، فيُحفَظ التعديل فورًا في
   *  قاعدة البيانات ولا يضيع عند مغادرة الصفحة أو تحديثها. */
  async function saveClosing(openingValue: number) {
    setSaving(true);
    const supabase = createClient();
    const net = collected - partsCost - labourCost - expenses - losses;
    const closingBal = openingValue + net;
    const { error } = await supabase.from("closings").upsert(
      {
        shop_id: shopId,
        date,
        opening_balance: openingValue,
        collected,
        parts_cost: partsCost,
        labour_cost: labourCost,
        expenses,
        losses,
        net_profit: net,
        closing_balance: closingBal,
      },
      { onConflict: "shop_id,date" },
    );
    setSaving(false);
    if (error) {
      alert(t("error_generic"));
      return false;
    }
    return true;
  }

  async function closeDay() {
    if (!window.confirm(t("close_day_confirm"))) return;
    const ok = await saveClosing(opening);
    if (!ok) return;
    setMsg(t("closing_saved"));
    router.refresh();
  }

  async function saveOpening() {
    const ok = await saveClosing(newOpening);
    if (!ok) return;
    setOpening(newOpening);
    setEditOpen(false);
    setMsg(t("opening_saved"));
    router.refresh();
  }

  function row(label: string, value: number, gold = false) {
    return (
      <div className="flex justify-between text-sm">
        <span className="text-slate-400">{label}</span>
        <b className={gold ? "text-gold" : ""}>{fmtMoney(value)}</b>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("daily_closing")}</h1>
      <div className="text-sm text-slate-400">{formatDate(date)}</div>
      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}

      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">{t("opening_balance")}</span>
          <div className="flex items-center gap-2">
            <b>{fmtMoney(opening)}</b>
            {openingEditable && (
              <Btn
                variant="ghost"
                onClick={() => {
                  setNewOpening(opening);
                  setEditOpen(true);
                }}
              >
                {t("edit_opening_balance")}
              </Btn>
            )}
          </div>
        </div>
        {rolledOver && (
          <div className="text-xs text-slate-500">
            {t("opening_from_prev")} ({fmtMoney(Number(prevClosing!.closing_balance))})
          </div>
        )}
        {!todayClosing && !prevClosing && accountsTotal > 0 && (
          <div className="text-xs text-slate-500">
            {t("opening_balance")}: {fmtMoney(accountsTotal)}
          </div>
        )}
        {row(t("collected"), collected)}
        {showPartsCost && row(t("parts_labour_costs"), partsCost + labourCost)}
        {row(t("expenses_losses"), expenses + losses)}
        {showPartsCost && (
          <div className="border-t border-line pt-2">
            {row(t("net_profit"), netProfit, true)}
          </div>
        )}
        <div className="border-t border-line pt-2">
          {row(t("closing_balance"), closingBalance, true)}
        </div>
      </Card>

      <Btn className="w-full" onClick={closeDay} disabled={saving}>
        {saving ? t("saving") : t("close_day")}
      </Btn>
      {todayClosing && (
        <div className="text-center text-xs text-slate-500">
          {t("closing_balance")}: {fmtMoney(todayClosing.closing_balance)}
        </div>
      )}

      <Card>
        <h2 className="mb-3 font-black text-gold">{t("previous_closings")}</h2>
        {closings.length === 0 ? (
          <p className="text-sm text-slate-400">{t("no_data")}</p>
        ) : (
          <div className="space-y-2">
            {closings.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-line bg-navy2 p-2 text-sm"
              >
                <span>{formatDate(c.date)}</span>
                {showPartsCost && (
                  <span className="text-slate-400">
                    {t("net_profit")}: {fmtMoney(c.net_profit)}
                  </span>
                )}
                <b className="text-gold">{fmtMoney(c.closing_balance)}</b>
              </div>
            ))}
          </div>
        )}
      </Card>

      {editOpen && (
        <Modal title={t("edit_opening_balance")} onClose={() => setEditOpen(false)}>
          <div className="space-y-3">
            <Field label={t("new_opening")}>
              <input
                type="number"
                min={0}
                value={newOpening || ""}
                onChange={(e) => setNewOpening(Number(e.target.value) || 0)}
              />
            </Field>
            <Btn className="w-full" onClick={saveOpening} disabled={saving}>
              {saving ? t("saving") : t("save")}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
