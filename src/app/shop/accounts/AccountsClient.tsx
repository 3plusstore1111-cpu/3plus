"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { CashAccount, Transaction, TransactionType } from "@/lib/types";
import type { SupplierDebt } from "@/lib/data";
import { fmtMoney, formatDateTime } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, EmptyState, Field, Modal } from "@/components/ui";

/** مبلغ الحركة بإشارته: الوارد والتحويل الوارد موجب، والباقي سالب.
 *  التحويل يُسجَّل كحركتين: سالبة من المصدر وموجبة للوجهة. */
export function signedAmount(t: Transaction): number {
  if (t.type === "income") return Number(t.amount);
  if (t.type === "transfer") return Number(t.amount);
  return -Number(t.amount);
}

const TX_LABEL: Record<TransactionType, "tx_income" | "tx_expense" | "tx_transfer" | "tx_loss" | "tx_refund" | "tx_parts" | "tx_labour"> = {
  income: "tx_income",
  expense: "tx_expense",
  transfer: "tx_transfer",
  loss: "tx_loss",
  refund: "tx_refund",
  parts: "tx_parts",
  labour: "tx_labour",
};

export default function AccountsClient({
  shopId,
  accounts,
  transactions,
  debts,
  zeroEnabled,
  showPartsCost,
}: {
  shopId: string;
  accounts: CashAccount[];
  transactions: Transaction[];
  debts: SupplierDebt[];
  zeroEnabled: boolean;
  showPartsCost: boolean;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [txOpen, setTxOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [txType, setTxType] = useState<"income" | "expense">("income");
  const [txAccount, setTxAccount] = useState(accounts[0]?.id ?? "");
  const [txAmount, setTxAmount] = useState(0);
  const [txDesc, setTxDesc] = useState("");
  const [fromAccount, setFromAccount] = useState(accounts[0]?.id ?? "");
  const [toAccount, setToAccount] = useState(accounts[1]?.id ?? accounts[0]?.id ?? "");
  const [transferAmount, setTransferAmount] = useState(0);
  const [msg, setMsg] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [accName, setAccName] = useState("");
  const [accOpening, setAccOpening] = useState(0);
  const [accErr, setAccErr] = useState("");
  const [accBusy, setAccBusy] = useState(false);
  const [openDebt, setOpenDebt] = useState<string | null>(null);

  // حركات دفع تكلفة القطع لا تظهر للموظف إن كانت التكلفة مخفية عنه
  const visibleTransactions = showPartsCost
    ? transactions
    : transactions.filter((x) => x.type !== "parts");

  const balances = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of accounts) {
      const sum = transactions
        .filter((x) => x.cash_account_id === a.id)
        .reduce((s, x) => s + signedAmount(x), 0);
      map.set(a.id, Number(a.opening_balance) + sum);
    }
    return map;
  }, [accounts, transactions]);

  const totalBalance = useMemo(
    () => accounts.reduce((s, a) => s + (balances.get(a.id) ?? 0), 0),
    [accounts, balances],
  );

  const debtsTotal = useMemo(
    () => debts.reduce((s, d) => s + d.total, 0),
    [debts],
  );

  async function saveTransaction() {
    if (txAmount <= 0 || !txAccount) return;
    const supabase = createClient();
    const { error } = await supabase.from("transactions").insert({
      shop_id: shopId,
      cash_account_id: txAccount,
      type: txType,
      amount: txAmount,
      description: txDesc.trim() || null,
    });
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setTxOpen(false);
    setTxAmount(0);
    setTxDesc("");
    setMsg(t("transaction_saved"));
    router.refresh();
  }

  async function saveTransfer() {
    if (transferAmount <= 0 || !fromAccount || !toAccount || fromAccount === toAccount) return;
    const supabase = createClient();
    const { error } = await supabase.from("transactions").insert([
      {
        shop_id: shopId,
        cash_account_id: fromAccount,
        type: "transfer",
        amount: -transferAmount,
        description: t("transfer"),
      },
      {
        shop_id: shopId,
        cash_account_id: toAccount,
        type: "transfer",
        amount: transferAmount,
        description: t("transfer"),
      },
    ]);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setTransferOpen(false);
    setTransferAmount(0);
    setMsg(t("transfer_success"));
    router.refresh();
  }

  async function saveAccount() {
    const name = accName.trim();
    if (!name) {
      setAccErr(t("account_name_required"));
      return;
    }
    setAccBusy(true);
    setAccErr("");
    const supabase = createClient();
    const { data, error } = await supabase
      .from("cash_accounts")
      .insert({ shop_id: shopId, name, opening_balance: accOpening || 0 })
      .select("id")
      .single();
    setAccBusy(false);
    if (error || !data) {
      setAccErr(t("error_generic"));
      return;
    }
    // لو لم يكن هناك درج قبل ذلك، اجعل الجديد هو المختار في الحركات والتحويل.
    if (!txAccount) setTxAccount(data.id);
    if (!fromAccount) setFromAccount(data.id);
    if (!toAccount) setToAccount(data.id);
    setAddOpen(false);
    setAccName("");
    setAccOpening(0);
    setMsg(t("account_added"));
    router.refresh();
  }

  async function zeroBalances() {
    if (!window.confirm(t("confirm_zero"))) return;
    const supabase = createClient();
    for (const a of accounts) {
      const txSum = transactions
        .filter((x) => x.cash_account_id === a.id)
        .reduce((s, x) => s + signedAmount(x), 0);
      // الرصيد = الرصيد الافتتاحي + الحركات؛ نضبط الافتتاحي بعكس مجموع
      // الحركات فيصبح الرصيد صفرًا مع بقاء سجل الحركات كاملًا.
      await supabase
        .from("cash_accounts")
        .update({ opening_balance: -txSum })
        .eq("id", a.id);
    }
    setMsg(t("zero_done"));
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("drawer_accounts")}</h1>
      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}

      <Card className="flex items-center justify-between">
        <span className="font-bold">{t("total_balance")}</span>
        <b className="text-lg text-gold">{fmtMoney(totalBalance)}</b>
      </Card>

      {accounts.length === 0 ? (
        <EmptyState text={t("no_accounts")} />
      ) : (
        <div className="space-y-2">
          {accounts.map((a) => (
            <Card key={a.id} className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-black">{a.name}</span>
                <b className="text-gold">{fmtMoney(balances.get(a.id) ?? 0)}</b>
              </div>
              <div className="text-xs text-slate-400">
                {t("opening_balance")}: {fmtMoney(a.opening_balance)}
                {a.is_default ? " • ★" : ""}
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={() => setTxOpen(true)}>{t("add_transaction")}</Btn>
        <Btn
          variant="ghost"
          onClick={() => setTransferOpen(true)}
          disabled={accounts.length < 2}
        >
          {t("transfer")}
        </Btn>
      </div>
      <Btn
        variant="ghost"
        className="w-full"
        onClick={() => {
          setAccErr("");
          setAddOpen(true);
        }}
      >
        {t("add_account")}
      </Btn>
      {zeroEnabled && (
        <Btn variant="danger" className="w-full" onClick={zeroBalances}>
          {t("zero_balances")}
        </Btn>
      )}

      {showPartsCost && (
      <Card>
        <div className="flex items-center justify-between">
          <h2 className="font-black text-gold">{t("suppliers_account")}</h2>
          <b className="text-amber-300">{fmtMoney(debtsTotal)}</b>
        </div>
        {debts.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">
            {t("no_supplier_debts")}
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {debts.map((d) => (
              <div
                key={d.supplier_id}
                className="rounded-xl border border-line bg-navy2"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenDebt(openDebt === d.supplier_id ? null : d.supplier_id)
                  }
                  className="flex w-full items-center justify-between gap-2 p-2 text-sm"
                >
                  <div className="min-w-0 text-start">
                    <div className="truncate font-bold">{d.supplier_name}</div>
                    <div className="text-xs text-slate-400" dir="ltr">
                      {d.supplier_phone ?? "—"}
                    </div>
                  </div>
                  <b className="shrink-0 text-amber-300">
                    {fmtMoney(d.total)}
                  </b>
                </button>
                {openDebt === d.supplier_id && (
                  <div className="space-y-1 border-t border-line p-2">
                    {d.items.map((it, i) => (
                      <Link
                        key={`${it.repair_id}-${i}`}
                        href={`/shop/maintenance/${it.repair_id}`}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-bold">
                            {it.part_name ?? t("repair_parts_label")}
                          </div>
                          <div className="text-xs text-slate-400" dir="ltr">
                            {it.repair_code} • {formatDateTime(it.repair_date)}
                          </div>
                        </div>
                        <b className="shrink-0">{fmtMoney(it.amount)}</b>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
      )}

      <Card>
        <h2 className="mb-3 font-black text-gold">{t("transactions")}</h2>
        {visibleTransactions.length === 0 ? (
          <EmptyState text={t("no_data")} />
        ) : (
          <div className="space-y-2">
            {visibleTransactions.map((x) => (
              <div
                key={x.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-navy2 p-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold">{t(TX_LABEL[x.type])}</div>
                  <div className="truncate text-xs text-slate-400">
                    {x.description || "—"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatDateTime(x.created_at)}
                  </div>
                </div>
                <b
                  className={
                    signedAmount(x) >= 0 ? "text-emerald-400" : "text-red-400"
                  }
                >
                  {signedAmount(x) >= 0 ? "+" : ""}
                  {fmtMoney(signedAmount(x))}
                </b>
              </div>
            ))}
          </div>
        )}
      </Card>

      {txOpen && (
        <Modal title={t("add_transaction")} onClose={() => setTxOpen(false)}>
          <div className="space-y-3">
            <Field label={t("tx_type")}>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as "income" | "expense")}
              >
                <option value="income">{t("tx_income")}</option>
                <option value="expense">{t("tx_expense")}</option>
              </select>
            </Field>
            <Field label={t("account")}>
              <select value={txAccount} onChange={(e) => setTxAccount(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Field>
            <Field label={t("amount")}>
              <input
                type="number"
                min={0}
                value={txAmount || ""}
                onChange={(e) => setTxAmount(Number(e.target.value) || 0)}
              />
            </Field>
            <Field label={t("description")}>
              <input value={txDesc} onChange={(e) => setTxDesc(e.target.value)} />
            </Field>
            <Btn className="w-full" onClick={saveTransaction}>
              {t("save")}
            </Btn>
          </div>
        </Modal>
      )}

      {transferOpen && (
        <Modal title={t("transfer")} onClose={() => setTransferOpen(false)}>
          <div className="space-y-3">
            <Field label={t("from_account")}>
              <select value={fromAccount} onChange={(e) => setFromAccount(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Field>
            <Field label={t("to_account")}>
              <select value={toAccount} onChange={(e) => setToAccount(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </Field>
            <Field label={t("amount")}>
              <input
                type="number"
                min={0}
                value={transferAmount || ""}
                onChange={(e) => setTransferAmount(Number(e.target.value) || 0)}
              />
            </Field>
            <Btn className="w-full" onClick={saveTransfer}>
              {t("save")}
            </Btn>
          </div>
        </Modal>
      )}

      {addOpen && (
        <Modal title={t("add_account")} onClose={() => setAddOpen(false)}>
          <div className="space-y-3">
            <Field label={t("account_name")}>
              <input
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="كاش / انستا / محفظتي"
              />
            </Field>
            <Field label={t("opening_balance")}>
              <input
                type="number"
                min={0}
                value={accOpening || ""}
                onChange={(e) => setAccOpening(Number(e.target.value) || 0)}
              />
            </Field>
            {accErr && (
              <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-red-300">
                {accErr}
              </p>
            )}
            <Btn className="w-full" onClick={saveAccount} disabled={accBusy}>
              {accBusy ? t("loading") : t("save")}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
