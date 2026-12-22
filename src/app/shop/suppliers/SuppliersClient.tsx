"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { CashAccount, Supplier } from "@/lib/types";
import type { SupplierDebt, SupplierPayment } from "@/lib/data";
import { fmtMoney, formatDate } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { notifyShop } from "@/lib/notify";
import {
  allocateSupplierPayment,
  encodeSupplierPaymentNote,
  parseSupplierPaymentNote,
} from "@/lib/supplier-payments";
import { Btn, Card, EmptyState, Field, Modal } from "@/components/ui";

export default function SuppliersClient({
  shopId,
  suppliers,
  debts,
  payments,
  accounts,
  enabled,
  showAmounts,
}: {
  shopId: string;
  suppliers: Supplier[];
  debts: SupplierDebt[];
  payments: SupplierPayment[];
  accounts: CashAccount[];
  enabled: boolean;
  /** المبالغ والدفعات تظهر فقط لمن يرى تكلفة القطع */
  showAmounts: boolean;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone, ] = useState("");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [paying, setPaying] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payAccount, setPayAccount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [payBusy, setPayBusy] = useState(false);

  const debtOf = (id: string) => debts.find((d) => d.supplier_id === id);
  const paymentsOf = (id: string) =>
    payments.filter((p) => p.supplier_id === id);
  const defaultAccount =
    accounts.find((a) => a.is_default)?.id ?? accounts[0]?.id ?? "";

  function openAdd() {
    setEditing(null);
    setName("");
    setPhone("");
    setNotes("");
    setFormOpen(true);
  }

  function openEdit(s: Supplier) {
    setEditing(s);
    setName(s.name);
    setPhone(s.phone ?? "");
    setNotes(s.notes ?? "");
    setFormOpen(true);
  }

  async function save() {
    if (!name.trim()) return;
    const supabase = createClient();
    const payload = {
      shop_id: shopId,
      name: name.trim(),
      phone: phone.trim() || null,
      notes: notes.trim() || null,
    };
    const { error } = editing
      ? await supabase.from("suppliers").update(payload).eq("id", editing.id)
      : await supabase.from("suppliers").insert(payload);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setFormOpen(false);
    setMsg(t("item_saved"));
    router.refresh();
  }

  async function removeItem(s: Supplier) {
    const owed = debtOf(s.id)?.total ?? 0;
    const warn =
      owed > 0
        ? `${t("delete_supplier_warn")}\n${t("owed_to_supplier")}: ${fmtMoney(owed)}`
        : t("confirm_delete");
    if (!window.confirm(warn)) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("suppliers")
      .delete()
      .eq("id", s.id);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setMsg(t("item_deleted"));
    router.refresh();
  }

  function openPay(s: Supplier) {
    setPaying(s);
    setPayAmount(debtOf(s.id)?.total ?? 0);
    setPayAccount(defaultAccount);
    setPayNote("");
  }

  // دفع دفعة للمورد: تُوزَّع على أقدم مستحقاته أولًا وتُسجَّل
  // حركات "تكلفة قطع" مرتبطة بكل صيانة، فينقص المستحق ويتوازن
  // الدرج والتقفيل، وعند دفع تكلفة قطع الصيانة لاحقًا يُدفع
  // المتبقي فقط (لا يُدفع المبلغ مرتين). التوزيع يُحفظ في
  // سجل الدفعة حتى لا تُخصم من مستحق مورد آخر في نفس الصيانة.
  // سجل الدفعة يُكتب أولًا: إن لم يكن تحديث قاعدة البيانات
  // (0010) قد شُغِّل بعد، تتوقف العملية قبل تحرك أي مبلغ.
  async function payInstallment() {
    if (!paying || payAmount <= 0 || payBusy) return;
    const debt = debtOf(paying.id);
    const owed = debt?.total ?? 0;
    if (payAmount > owed) {
      alert(t("amount_over_debt"));
      return;
    }
    if (!payAccount) {
      alert(t("select_account_first"));
      return;
    }
    if (
      !window.confirm(
        `${t("pay_installment")} — ${paying.name}: ${fmtMoney(payAmount)}`,
      )
    )
      return;
    setPayBusy(true);
    const supabase = createClient();
    let paymentId: string | null = null;
    try {
      const allocations = allocateSupplierPayment(debt?.items ?? [], payAmount);
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { data: paymentRow, error: pErr } = await supabase
        .from("supplier_payments")
        .insert({
          shop_id: shopId,
          supplier_id: paying.id,
          supplier_name: paying.name,
          amount: payAmount,
          cash_account_id: payAccount || null,
          note: encodeSupplierPaymentNote(payNote, allocations),
          created_by: user?.id ?? null,
        })
        .select("id")
        .single();
      if (pErr) {
        alert(t("db_update_needed"));
        return;
      }
      paymentId = paymentRow.id;
      const codeOf = (repairId: string) =>
        debt?.items.find((i) => i.repair_id === repairId)?.repair_code ?? "";
      for (const alloc of allocations) {
        const { error } = await supabase.from("transactions").insert({
          shop_id: shopId,
          cash_account_id: payAccount || null,
          type: "parts",
          amount: alloc.amount,
          description: `${t("pay_installment")} — ${paying.name} — ${codeOf(alloc.repair_id)}`,
          repair_id: alloc.repair_id,
        });
        if (error) throw error;
      }
      void notifyShop({
        shopId,
        type: "supplier_payment",
        title: "تم دفع دفعة لمورد",
        body: `${paying.name}: ${fmtMoney(payAmount)}`,
      });
      setPaying(null);
      setMsg(t("installment_saved"));
      router.refresh();
    } catch {
      // تراجع عن سجل الدفعة حتى لا ينقص المستحق بلا مبلغ خرج فعلًا
      if (paymentId) {
        await supabase.from("supplier_payments").delete().eq("id", paymentId);
      }
      alert(t("error_generic"));
    } finally {
      setPayBusy(false);
    }
  }

  if (!enabled) {
    return (
      <Card>
        <EmptyState text={t("feature_disabled")} />
      </Card>
    );
  }

  const grandOwed = debts.reduce((s, d) => s + d.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-gold">{t("suppliers")}</h1>
        <Btn onClick={openAdd}>+ {t("add_supplier")}</Btn>
      </div>
      {showAmounts && grandOwed > 0 && (
        <Card className="flex items-center justify-between">
          <span className="text-sm text-slate-300">
            {t("suppliers_account")}
          </span>
          <b className="text-lg text-amber-300">{fmtMoney(grandOwed)}</b>
        </Card>
      )}
      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}
      {suppliers.length === 0 ? (
        <EmptyState text={t("no_suppliers")} />
      ) : (
        <div className="space-y-2">
          {suppliers.map((s) => {
            const debt = debtOf(s.id);
            const owed = debt?.total ?? 0;
            const history = paymentsOf(s.id);
            const open = openId === s.id;
            return (
              <Card key={s.id} className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black">{s.name}</div>
                    {s.phone && (
                      <div className="text-sm text-slate-300" dir="ltr">
                        {s.phone}
                      </div>
                    )}
                    {s.notes && (
                      <div className="text-xs text-slate-400">{s.notes}</div>
                    )}
                  </div>
                  {showAmounts && (
                  <div className="text-end">
                    <div className="text-xs text-slate-400">
                      {t("owed_to_supplier")}
                    </div>
                    <b className={owed > 0 ? "text-amber-300" : "text-emerald-300"}>
                      {owed > 0 ? fmtMoney(owed) : t("no_debt")}
                    </b>
                    {(debt?.paid_total ?? 0) > 0 && (
                      <div className="text-xs text-slate-400">
                        {t("paid_total")}: {fmtMoney(debt!.paid_total)}
                      </div>
                    )}
                  </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {showAmounts && owed > 0 && (
                    <Btn onClick={() => openPay(s)}>
                      {t("pay_installment")}
                    </Btn>
                  )}
                  {showAmounts && (
                  <Btn
                    variant="ghost"
                    onClick={() => setOpenId(open ? null : s.id)}
                  >
                    {open ? "▲" : "▼"} {t("payment_history")}
                  </Btn>
                  )}
                  <Btn variant="ghost" onClick={() => openEdit(s)}>
                    {t("edit")}
                  </Btn>
                  {showAmounts && (
                    <Btn variant="danger" onClick={() => removeItem(s)}>
                      {t("delete")}
                    </Btn>
                  )}
                </div>
                {showAmounts && open && (
                  <div className="space-y-2 border-t border-line pt-2">
                    {debt && debt.items.length > 0 && (
                      <div className="space-y-1">
                        {debt.items.map((item, i) => (
                          <div
                            key={`${item.repair_id}-${i}`}
                            className="flex justify-between text-sm"
                          >
                            <span className="text-slate-300">
                              {item.repair_code}
                              {item.part_name ? ` — ${item.part_name}` : ""}{" "}
                              <span className="text-xs text-slate-500">
                                {formatDate(item.repair_date)}
                              </span>
                            </span>
                            <b>{fmtMoney(item.amount)}</b>
                          </div>
                        ))}
                      </div>
                    )}
                    {history.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-slate-400">
                          {t("payment_history")}
                        </div>
                        {history.map((p) => (
                          <div
                            key={p.id}
                            className="flex justify-between text-sm"
                          >
                            <span className="text-slate-300">
                              {formatDate(p.created_at)}
                              {parseSupplierPaymentNote(p.note).userNote
                                ? ` — ${parseSupplierPaymentNote(p.note).userNote}`
                                : ""}
                            </span>
                            <b className="text-emerald-300">
                              {fmtMoney(Number(p.amount))}
                            </b>
                          </div>
                        ))}
                      </div>
                    )}
                    {(!debt || debt.items.length === 0) &&
                      history.length === 0 && (
                        <div className="text-sm text-slate-400">
                          {t("no_debt")}
                        </div>
                      )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {formOpen && (
        <Modal
          title={editing ? t("edit") : t("add_supplier")}
          onClose={() => setFormOpen(false)}
        >
          <div className="space-y-3">
            <Field label={t("supplier_name")}>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t("supplier_phone")}>
              <input
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>
            <Field label={t("supplier_notes")}>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <Btn className="w-full" onClick={save}>
              {t("save")}
            </Btn>
          </div>
        </Modal>
      )}

      {paying && (
        <Modal
          title={`${t("pay_installment")} — ${paying.name}`}
          onClose={() => setPaying(null)}
        >
          <div className="space-y-3">
            <div className="flex justify-between rounded-xl bg-amber-500/10 px-3 py-2 text-sm">
              <span className="text-amber-300">{t("owed_to_supplier")}</span>
              <b>{fmtMoney(debtOf(paying.id)?.total ?? 0)}</b>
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
            <Field label={t("supplier_notes")}>
              <input
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
              />
            </Field>
            <Btn
              className="w-full"
              onClick={payInstallment}
              disabled={payBusy || payAmount <= 0}
            >
              {t("pay_installment")}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
