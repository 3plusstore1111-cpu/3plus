"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { CashAccount } from "@/lib/types";
import { planCommissionPayment, type StaffMember } from "@/lib/commission";
import { fmtMoney, formatDate } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { notifyShop } from "@/lib/notify";
import { Btn, Card, EmptyState, Field, Modal } from "@/components/ui";

export interface CommissionRow {
  id: string;
  employee_id: string | null;
  repair_id: string | null;
  amount: number;
  basis: string;
  rate_value: number;
  status: "pending" | "confirmed" | "paid";
  paid_at: string | null;
  created_at: string;
  repairs: {
    code: string;
    device_type: string;
    device_model: string;
  } | null;
}

export default function StaffClient({
  shopId,
  staff,
  commissions,
  accounts,
  canPay,
}: {
  shopId: string;
  staff: StaffMember[];
  commissions: CommissionRow[];
  accounts: CashAccount[];
  /** صاحب المحل/المالك يدفع؛ الموظف يرى حسابه فقط */
  canPay: boolean;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [paying, setPaying] = useState<StaffMember | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payAccount, setPayAccount] = useState(
    accounts.find((a) => a.is_default)?.id ?? accounts[0]?.id ?? "",
  );
  const [busy, setBusy] = useState(false);

  const rowsOf = (id: string) =>
    commissions.filter((c) => c.employee_id === id);
  const sum = (rows: CommissionRow[], status: string) =>
    rows
      .filter((r) => r.status === status)
      .reduce((s, r) => s + Number(r.amount || 0), 0);

  function commissionLabel(m: StaffMember): string {
    if (m.commission_type === "none") return t("commission_none");
    const v = Number(m.commission_value || 0);
    if (m.commission_type === "fixed")
      return `${t("commission_fixed")}: ${fmtMoney(v)}`;
    if (m.commission_type === "percent_profit")
      return `${t("commission_percent_profit")}: ${v}٪`;
    return `${t("commission_percent_service")}: ${v}٪`;
  }

  function openPay(m: StaffMember) {
    setPaying(m);
    setPayAmount(sum(rowsOf(m.id), "confirmed"));
  }

  // دفع العمولة: حركة "تكلفة شغل" من الدرج (تظهر في التقفيل
  // والحسابات كمبلغ خارج) + تعليم أقدم العمولات المؤكدة كمدفوعة
  // بقدر المبلغ (FIFO). الدفع الجزئي يقسم الصف: المدفوع يبقى
  // مرتبطًا بالصيانة والباقي صف مؤكد جديد، فلا يضيع ولا يتكرر.
  async function payCommission() {
    if (!paying || payAmount <= 0 || busy) return;
    const due = sum(rowsOf(paying.id), "confirmed");
    if (payAmount > due) {
      alert(t("amount_over_debt"));
      return;
    }
    if (!payAccount) {
      alert(t("select_account_first"));
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("transactions").insert({
        shop_id: shopId,
        cash_account_id: payAccount || null,
        type: "labour",
        amount: payAmount,
        description: `${t("pay_commission")} — ${paying.full_name || paying.email}`,
      });
      if (error) throw error;
      const confirmed = rowsOf(paying.id).filter(
        (r) => r.status === "confirmed",
      );
      const plan = planCommissionPayment(confirmed, payAmount);
      const now = new Date().toISOString();
      for (const row of plan.payFull) {
        await supabase
          .from("employee_commissions")
          .update({
            status: "paid",
            paid_at: now,
            cash_account_id: payAccount || null,
          })
          .eq("id", row.id);
      }
      if (plan.split) {
        const original = confirmed.find((r) => r.id === plan.split!.id);
        await supabase
          .from("employee_commissions")
          .update({
            amount: plan.split.paidAmount,
            status: "paid",
            paid_at: now,
            cash_account_id: payAccount || null,
          })
          .eq("id", plan.split.id);
        await supabase.from("employee_commissions").insert({
          shop_id: shopId,
          employee_id: paying.id,
          repair_id: null,
          amount: plan.split.remainderAmount,
          basis: original?.basis ?? "fixed",
          rate_value: original?.rate_value ?? 0,
          status: "confirmed",
        });
      }
      void notifyShop({
        shopId,
        type: "commission_paid",
        title: "تم دفع عمولة موظف",
        body: `${paying.full_name || paying.email}: ${fmtMoney(payAmount)}`,
      });
      setPaying(null);
      setMsg(t("commission_paid_done"));
      router.refresh();
    } catch {
      alert(t("error_generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("staff_accounting")}</h1>
      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}
      {staff.length === 0 ? (
        <EmptyState text={t("no_staff")} />
      ) : (
        <div className="space-y-2">
          {staff.map((m) => {
            const rows = rowsOf(m.id);
            const pending = sum(rows, "pending");
            const due = sum(rows, "confirmed");
            const paid = sum(rows, "paid");
            const open = openId === m.id;
            return (
              <Card key={m.id} className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black">
                      {m.full_name || m.email}
                    </div>
                    <div className="text-xs text-slate-400">
                      {commissionLabel(m)}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-xs text-slate-400">
                      {t("commission_due")}
                    </div>
                    <b className={due > 0 ? "text-amber-300" : "text-emerald-300"}>
                      {fmtMoney(due)}
                    </b>
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                  <span>
                    {t("commission_pending")}: {fmtMoney(pending)}
                  </span>
                  <span>
                    {t("commission_paid_total")}: {fmtMoney(paid)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {canPay && due > 0 && (
                    <Btn onClick={() => openPay(m)}>
                      {t("pay_commission")}
                    </Btn>
                  )}
                  <Btn
                    variant="ghost"
                    onClick={() => setOpenId(open ? null : m.id)}
                  >
                    {open ? "▲" : "▼"} {t("payment_history")}
                  </Btn>
                </div>
                {open && (
                  <div className="space-y-1 border-t border-line pt-2">
                    {rows.length === 0 ? (
                      <div className="text-sm text-slate-400">
                        {t("no_debt")}
                      </div>
                    ) : (
                      rows.map((r) => (
                        <div
                          key={r.id}
                          className="flex justify-between text-sm"
                        >
                          <span className="text-slate-300">
                            {r.repairs
                              ? `${r.repairs.code} — ${r.repairs.device_type} ${r.repairs.device_model}`
                              : "—"}{" "}
                            <span className="text-xs text-slate-500">
                              {formatDate(r.created_at)}
                            </span>
                          </span>
                          <b
                            className={
                              r.status === "paid"
                                ? "text-emerald-300"
                                : r.status === "confirmed"
                                  ? "text-amber-300"
                                  : "text-slate-400"
                            }
                          >
                            {fmtMoney(Number(r.amount))}
                            {r.status === "pending"
                              ? ` (${t("commission_pending")})`
                              : ""}
                          </b>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {paying && (
        <Modal
          title={`${t("pay_commission")} — ${paying.full_name || paying.email}`}
          onClose={() => setPaying(null)}
        >
          <div className="space-y-3">
            <div className="flex justify-between rounded-xl bg-amber-500/10 px-3 py-2 text-sm">
              <span className="text-amber-300">{t("commission_due")}</span>
              <b>{fmtMoney(sum(rowsOf(paying.id), "confirmed"))}</b>
            </div>
            <Field label={t("installment_amount")}>
              <input
                type="number"
                inputMode="decimal"
                value={payAmount || ""}
                onChange={(e) => setPayAmount(Number(e.target.value))}
              />
            </Field>
            <Field label={t("account")}>
              <select
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value)}
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Btn
              className="w-full"
              onClick={payCommission}
              disabled={busy || payAmount <= 0}
            >
              {t("pay_commission")}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
