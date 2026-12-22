"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type {
  CashAccount,
  InventoryItem,
  Repair,
  RepairPart,
  RepairStatus,
  Shop,
  Supplier,
} from "@/lib/types";
import {
  customerWhatsappMessage,
  fmtMoney,
  formatDateTime,
  profitOf,
  remainingOf,
  STATUS_LABELS,
  trackUrl,
  waLink,
} from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { notifyShop } from "@/lib/notify";
import { confirmCommission } from "@/lib/commission";
import { Btn, Card, Field, Modal } from "@/components/ui";
import StatusBadge from "@/components/StatusBadge";
import Receipt from "@/components/Receipt";
import QRCode from "@/components/QRCode";

const ALL_STATUSES: RepairStatus[] = [
  "new",
  "in_progress",
  "ready",
  "delivered",
  "cancelled",
];

export default function RepairDetailClient({
  shop,
  repair: initial,
  parts: initialParts,
  accounts,
  inventory,
  suppliers,
  partsPaid: partsPaidInitial,
  labourPaid: labourPaidInitial,
  partsPaidAmount: partsPaidAmountInitial,
  labourPaidAmount: labourPaidAmountInitial,
  receiptsEnabled,
  qrEnabled,
  inventoryEnabled,
  autoWhatsapp,
  showPartsCost,
  canManage,
}: {
  shop: Shop;
  repair: Repair;
  parts: RepairPart[];
  accounts: CashAccount[];
  inventory: InventoryItem[];
  suppliers: Supplier[];
  partsPaid: boolean;
  labourPaid: boolean;
  partsPaidAmount: number;
  labourPaidAmount: number;
  receiptsEnabled: boolean;
  qrEnabled: boolean;
  inventoryEnabled: boolean;
  autoWhatsapp: boolean;
  showPartsCost: boolean;
  /** المالك أو صاحب المحل — له الحذف النهائي وإرجاع الجهاز */
  canManage: boolean;
}) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [repair, setRepair] = useState(initial);
  const [parts, setParts] = useState(initialParts);
  const [partsPaid, setPartsPaid] = useState(partsPaidInitial);
  const [labourPaid, setLabourPaid] = useState(labourPaidInitial);
  const [partsPaidAmount, setPartsPaidAmount] = useState(partsPaidAmountInitial);
  const [labourPaidAmount, setLabourPaidAmount] = useState(labourPaidAmountInitial);
  const [collectOpen, setCollectOpen] = useState(false);
  const [collectAmount, setCollectAmount] = useState(0);
  const [receiptKind, setReceiptKind] = useState<"receive" | "delivery" | null>(null);
  const [addPartOpen, setAddPartOpen] = useState(false);
  const [partItemId, setPartItemId] = useState("");
  const [partName, setPartName] = useState("");
  const [partCost, setPartCost] = useState(0);
  const [partSale, setPartSale] = useState(0);
  const [partQty, setPartQty] = useState(1);
  const [partPayStatus, setPartPayStatus] = useState<"paid" | "credit">("paid");
  const [partSupplierId, setPartSupplierId] = useState("");
  const [msg, setMsg] = useState("");

  // إجمالي المستحق للمورد من القطع الآجلة (تكلفة × كمية) ناقص
  // ما دُفع فعلًا على دفعات — عرض فقط، بلا أي قيد مالي
  const supplierCreditTotal = Math.max(
    0,
    parts
      .filter((p) => (p.pay_status ?? "paid") === "credit")
      .reduce((s, p) => s + Number(p.cost) * p.qty, 0) -
      (parts.length > 0 ? partsPaidAmount : 0),
  );

  // المستحق للمورد من تكلفة القطع الإجمالية (قطع بدون مخزون):
  // يُحسب فقط عندما لا توجد صفوف قطع لهذه الصيانة، حتى لا تُحسب
  // تكلفة قطع المخزون مرتين (هي تُعرض في سطرها الخاص أعلاه).
  const aggregateCredit =
    (repair.parts_pay_status ?? "paid") === "credit" && parts.length === 0
      ? Math.max(0, Number(repair.parts_cost) - partsPaidAmount)
      : 0;

  const [optStatus, setOptStatus] = useOptimistic(
    repair.status,
    (_s: RepairStatus, next: RepairStatus) => next,
  );

  const defaultAccount =
    repair.deposit_account_id ?? accounts.find((a) => a.is_default)?.id ?? accounts[0]?.id ?? null;

  async function changeStatus(next: RepairStatus) {
    startTransition(() => setOptStatus(next));
    const supabase = createClient();
    const { error } = await supabase
      .from("repairs")
      .update({ status: next })
      .eq("id", repair.id);
    if (error) {
      alert(t("error_generic"));
    } else {
      setRepair((r) => ({ ...r, status: next }));
      if (next === "ready" || next === "delivered") {
        if (next === "delivered") await confirmCommission(supabase, repair.id);
        void notifyShop({
          shopId: shop.id,
          type: next === "ready" ? "repair_ready" : "repair_delivered",
          title: next === "ready" ? "جهاز جاهز للاستلام" : "تم تسليم جهاز",
          body: `${repair.code} — ${repair.device_type} ${repair.device_model} — ${repair.customer_name}`,
          repairId: repair.id,
        });
      }
      if (next === "cancelled") {
        await supabase
          .from("employee_commissions")
          .delete()
          .eq("repair_id", repair.id)
          .in("status", ["pending", "confirmed"]);
      }
      if (next === "ready" && autoWhatsapp) {
        window.open(
          waLink(
            repair.customer_phone,
            `${shop.name}: ${t("repair_code")} ${repair.code} — ${lang === "ar" ? "جهازك جاهز للاستلام" : "Your device is ready for pickup"}`,
          ),
          "_blank",
        );
      }
    }
    router.refresh();
  }

  // تسليم الجهاز بضغطة واحدة: تحصيل المتبقي (إن وُجد) + دفع تكلفة
  // القطع والشغل (إن لم تُدفعا) + تغيير الحالة إلى "تم التسليم".
  // كل خطوة محمية بشرطها حتى لا يُحسب أي مبلغ مرتين.
  async function deliverDevice() {
    const remaining = remainingOf(repair);
    const partsCost = Math.max(
      0,
      Number(repair.parts_cost) - partsPaidAmount,
    );
    const labourCost = Math.max(
      0,
      Number(repair.labour_cost) - labourPaidAmount,
    );
    const lines = [
      repair.status === "delivered"
        ? t("settle_confirm")
        : t("deliver_confirm"),
    ];
    if (remaining > 0)
      lines.push(`${t("collect_payment")}: ${fmtMoney(remaining)}`);
    if (showPartsCost && partsCost > 0 && !partsPaid)
      lines.push(`${t("pay_parts")}: ${fmtMoney(partsCost)}`);
    if (labourCost > 0 && !labourPaid)
      lines.push(`${t("pay_labour")}: ${fmtMoney(labourCost)}`);
    if (!window.confirm(lines.join("\n"))) return;
    const supabase = createClient();
    const newDeposit = Number(repair.deposit) + remaining;
    // 1) تحصيل المتبقي من العميل
    if (remaining > 0) {
      const { error } = await supabase.from("transactions").insert({
        shop_id: shop.id,
        cash_account_id: defaultAccount,
        type: "income",
        amount: remaining,
        description: `${t("collect_payment")} — ${repair.code}`,
        repair_id: repair.id,
      });
      if (error) {
        alert(t("error_generic"));
        return;
      }
    }
    // 2) دفع تكلفة القطع (مرة واحدة فقط) + إغلاق آجلات المورد
    if (partsCost > 0 && !partsPaid) {
      const { error } = await supabase.from("transactions").insert({
        shop_id: shop.id,
        cash_account_id: defaultAccount,
        type: "parts",
        amount: partsCost,
        description: `${t("pay_parts")} — ${repair.code}`,
        repair_id: repair.id,
      });
      if (error) {
        alert(t("error_generic"));
        return;
      }
      await supabase
        .from("repairs")
        .update({ parts_pay_status: "paid" })
        .eq("id", repair.id);
      await supabase
        .from("repair_parts")
        .update({ pay_status: "paid" })
        .eq("repair_id", repair.id)
        .eq("pay_status", "credit");
    }
    // 3) دفع تكلفة الشغل (مرة واحدة فقط)
    if (labourCost > 0 && !labourPaid) {
      const { error } = await supabase.from("transactions").insert({
        shop_id: shop.id,
        cash_account_id: defaultAccount,
        type: "labour",
        amount: labourCost,
        description: `${t("pay_labour")} — ${repair.code}`,
        repair_id: repair.id,
      });
      if (error) {
        alert(t("error_generic"));
        return;
      }
    }
    // 4) الحالة + العربون + حالة المورد في تحديث واحد
    const { error: rErr } = await supabase
      .from("repairs")
      .update({
        status: "delivered",
        deposit: newDeposit,
        parts_pay_status: "paid",
      })
      .eq("id", repair.id);
    if (rErr) {
      alert(t("error_generic"));
      return;
    }
    startTransition(() => setOptStatus("delivered"));
    setRepair((r) => ({
      ...r,
      status: "delivered",
      deposit: newDeposit,
      parts_pay_status: "paid",
    }));
    if (partsCost > 0 && !partsPaid) {
      setPartsPaid(true);
      setPartsPaidAmount(Number(repair.parts_cost));
      setParts((p) =>
        p.map((x) =>
          x.pay_status === "credit"
            ? { ...x, pay_status: "paid" as const }
            : x,
        ),
      );
    }
    if (labourCost > 0 && !labourPaid) {
      setLabourPaid(true);
      setLabourPaidAmount(Number(repair.labour_cost));
    }
    setMsg(t("delivered_settled"));
    await confirmCommission(supabase, repair.id);
    void notifyShop({
      shopId: shop.id,
      type: "repair_delivered",
      title: "تم تسليم جهاز",
      body: `${repair.code} — ${repair.device_type} ${repair.device_model} — ${repair.customer_name}`,
      repairId: repair.id,
    });
    router.refresh();
  }

  async function collectPayment() {
    if (collectAmount <= 0) return;
    const supabase = createClient();
    const { error: tErr } = await supabase.from("transactions").insert({
      shop_id: shop.id,
      cash_account_id: defaultAccount,
      type: "income",
      amount: collectAmount,
      description: `${t("collect_payment")} — ${repair.code}`,
      repair_id: repair.id,
    });
    if (tErr) {
      alert(t("error_generic"));
      return;
    }
    const newDeposit = Number(repair.deposit) + collectAmount;
    await supabase
      .from("repairs")
      .update({ deposit: newDeposit })
      .eq("id", repair.id);
    setRepair((r) => ({ ...r, deposit: newDeposit }));
    setCollectOpen(false);
    setMsg(t("payment_saved"));
    void notifyShop({
      shopId: shop.id,
      type: "payment_collected",
      title: "تم تحصيل مبلغ",
      body: `${repair.code} — ${fmtMoney(collectAmount)} — ${repair.customer_name}`,
      repairId: repair.id,
    });
    setCollectAmount(0);
    router.refresh();
  }

  // إرجاع الجهاز للعميل بدون صيانة: رد العربون، إلغاء مستحق
  // المورد (القطعة ترجع للمورد)، إلغاء العمولة المعلقة،
  // والحالة تصبح "تم الإرجاع" فتخرج من المستحقات والأرباح.
  async function returnDevice() {
    const deposit = Number(repair.deposit);
    const creditTotal =
      supplierCreditTotal + aggregateCredit;
    const lines = [t("return_confirm")];
    if (deposit > 0)
      lines.push(`${t("refund_deposit")}: ${fmtMoney(deposit)}`);
    if (showPartsCost && creditTotal > 0)
      lines.push(`${t("cancel_supplier_credit")}: ${fmtMoney(creditTotal)}`);
    if (!window.confirm(lines.join("\n"))) return;
    const supabase = createClient();
    if (deposit > 0) {
      const { error } = await supabase.from("transactions").insert({
        shop_id: shop.id,
        cash_account_id: repair.deposit_account_id || defaultAccount,
        type: "refund",
        amount: deposit,
        description: `${t("refund_deposit")} — ${repair.code}`,
        repair_id: repair.id,
      });
      if (error) {
        alert(t("error_generic"));
        return;
      }
    }
    // إلغاء مستحق المورد: علامات الآجل تصبح مدفوعة فتخرج من حسابه
    await supabase
      .from("repairs")
      .update({ status: "returned", parts_pay_status: "paid" })
      .eq("id", repair.id);
    await supabase
      .from("repair_parts")
      .update({ pay_status: "paid" })
      .eq("repair_id", repair.id)
      .eq("pay_status", "credit");
    // إلغاء العمولة المعلقة/المؤكدة إن وجدت (الجدول قد لا يكون موجودًا بعد)
    await supabase
      .from("employee_commissions")
      .delete()
      .eq("repair_id", repair.id)
      .in("status", ["pending", "confirmed"]);
    setRepair((r) => ({ ...r, status: "returned", parts_pay_status: "paid" }));
    setParts((ps) => ps.map((p) => ({ ...p, pay_status: "paid" as const })));
    setMsg(t("device_returned_done"));
    void notifyShop({
      shopId: shop.id,
      type: "repair_returned",
      title: "تم إرجاع جهاز بدون صيانة",
      body: `${repair.code} — ${repair.device_type} ${repair.device_model} — ${repair.customer_name}`,
      repairId: repair.id,
    });
    router.refresh();
  }

  // حذف الصيانة نهائيًا كأنها لم تأتِ: حركاتها المالية تُحذف
  // (الأدراج تُحسب من الحركات فترجع كما كانت)، وقطعها وعمولتها
  // تُحذف تلقائيًا معها، ومستحق المورد يختفي من حسابه.
  async function deleteRepair() {
    if (!window.confirm(`${t("delete_repair_confirm")}\n${repair.code}`))
      return;
    const supabase = createClient();
    const { error: txErr } = await supabase
      .from("transactions")
      .delete()
      .eq("repair_id", repair.id);
    if (txErr) {
      alert(t("error_generic"));
      return;
    }
    const { error } = await supabase
      .from("repairs")
      .delete()
      .eq("id", repair.id);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    void notifyShop({
      shopId: shop.id,
      type: "repair_deleted",
      title: "تم حذف صيانة نهائيًا",
      body: `${repair.code} — ${repair.device_type} ${repair.device_model} — ${repair.customer_name}`,
    });
    router.push("/shop/maintenance");
    router.refresh();
  }

  async function payCost(kind: "parts" | "labour") {
    // ما تبقى فقط بعد أي دفعات سابقة للمورد
    const amount =
      kind === "parts"
        ? Math.max(0, Number(repair.parts_cost) - partsPaidAmount)
        : Math.max(0, Number(repair.labour_cost) - labourPaidAmount);
    if (amount <= 0) return;
    const supabase = createClient();
    const { error } = await supabase.from("transactions").insert({
      shop_id: shop.id,
      cash_account_id: defaultAccount,
      type: kind,
      amount,
      description: `${kind === "parts" ? t("pay_parts") : t("pay_labour")} — ${repair.code}`,
      repair_id: repair.id,
    });
    if (error) {
      alert(t("error_generic"));
      return;
    }
    if (kind === "parts") {
      setPartsPaid(true);
      setPartsPaidAmount(Number(repair.parts_cost));
      // دفع تكلفة القطع يعني "دفعت للمورد": تُغلق كل آجلات المورد
      // لهذه الصيانة (الإجمالي + قطع المخزون الآجلة) كعلامة فقط —
      // القيد المالي هو حركة parts نفسها، حتى لا تُحسب مرتين.
      await supabase
        .from("repairs")
        .update({ parts_pay_status: "paid" })
        .eq("id", repair.id);
      await supabase
        .from("repair_parts")
        .update({ pay_status: "paid" })
        .eq("repair_id", repair.id)
        .eq("pay_status", "credit");
      setRepair((r) => ({ ...r, parts_pay_status: "paid" }));
      setParts((p) =>
        p.map((x) =>
          x.pay_status === "credit"
            ? { ...x, pay_status: "paid" as const }
            : x,
        ),
      );
    } else {
      setLabourPaid(true);
      setLabourPaidAmount(Number(repair.labour_cost));
    }
    setMsg(t("cost_paid"));
    router.refresh();
  }

  async function addPart() {
    const supabase = createClient();
    const item = inventory.find((i) => i.id === partItemId);
    const name = item ? item.name : partName.trim();
    const cost = item ? Number(item.cost_price) : partCost;
    const sale = item ? Number(item.sale_price) : partSale;
    if (!name || partQty < 1) return;
    if (item && partQty > item.quantity) {
      alert(t("insufficient_stock"));
      return;
    }
    const { data: pr, error } = await supabase
      .from("repair_parts")
      .insert({
        repair_id: repair.id,
        inventory_item_id: item?.id ?? null,
        name,
        cost,
        sale_price: sale,
        qty: partQty,
        pay_status: partPayStatus,
        supplier_id: partSupplierId || null,
      })
      .select()
      .single();
    if (error || !pr) {
      alert(t("error_generic"));
      return;
    }
    if (item) {
      await supabase
        .from("inventory_items")
        .update({ quantity: item.quantity - partQty })
        .eq("id", item.id);
    }
    const newPartsCost = Number(repair.parts_cost) + cost * partQty;
    await supabase
      .from("repairs")
      .update({ parts_cost: newPartsCost })
      .eq("id", repair.id);
    setParts((p) => [...p, pr as RepairPart]);
    setRepair((r) => ({ ...r, parts_cost: newPartsCost }));
    setAddPartOpen(false);
    setPartItemId("");
    setPartName("");
    setPartCost(0);
    setPartSale(0);
    setPartQty(1);
    setPartPayStatus("paid");
    setPartSupplierId("");
    router.refresh();
  }

  // تسوية مع المورد: يقلب حالة القطعة الآجلة إلى "مدفوعة" فقط.
  // لا يُدخل أي قيد مالي — المبلغ يخرج مرة واحدة عبر زر "دفع تكلفة
  // القطع" الموجود أصلًا، حتى لا يُحسب مرتين في التقفيل والأرباح.
  async function settlePart(part: RepairPart) {
    const supabase = createClient();
    const { error } = await supabase
      .from("repair_parts")
      .update({ pay_status: "paid" })
      .eq("id", part.id);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setParts((p) =>
      p.map((x) => (x.id === part.id ? { ...x, pay_status: "paid" } : x)),
    );
    setMsg(t("cost_paid"));
    router.refresh();
  }

  // تسوية إجمالي المورد (تكلفة القطع بدون مخزون): يقلب parts_pay_status
  // إلى "مدفوعة" فقط، بلا أي قيد مالي — مثل زر تسوية القطعة.
  async function settleAggregate() {
    const supabase = createClient();
    const { error } = await supabase
      .from("repairs")
      .update({ parts_pay_status: "paid" })
      .eq("id", repair.id);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setRepair((r) => ({ ...r, parts_pay_status: "paid" }));
    setMsg(t("cost_paid"));
    router.refresh();
  }

  async function removePart(part: RepairPart) {
    const supabase = createClient();
    const { error } = await supabase
      .from("repair_parts")
      .delete()
      .eq("id", part.id);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    if (part.inventory_item_id) {
      const item = inventory.find((i) => i.id === part.inventory_item_id);
      if (item) {
        await supabase
          .from("inventory_items")
          .update({ quantity: item.quantity + part.qty })
          .eq("id", item.id);
      }
    }
    const newPartsCost = Math.max(
      0,
      Number(repair.parts_cost) - Number(part.cost) * part.qty,
    );
    await supabase
      .from("repairs")
      .update({ parts_cost: newPartsCost })
      .eq("id", repair.id);
    setParts((p) => p.filter((x) => x.id !== part.id));
    setRepair((r) => ({ ...r, parts_cost: newPartsCost }));
    router.refresh();
  }

  const warrantyLabel =
    repair.warranty_months === 0
      ? t("warranty_none")
      : lang === "ar"
        ? `${repair.warranty_months} ${repair.warranty_months === 1 ? "شهر" : "شهور"}`
        : `${repair.warranty_months} month(s)`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/shop/maintenance" className="text-sm font-bold text-gold">
          ← {t("back")}
        </Link>
        <StatusBadge status={optStatus} />
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}

      <Card className="space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-400">{t("repair_code")}</span>
          <b dir="ltr">{repair.code}</b>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t("customer_name")}</span>
          <b>{repair.customer_name}</b>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t("customer_phone")}</span>
          <b dir="ltr">{repair.customer_phone}</b>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t("device_type")}</span>
          <b>
            {repair.device_type} {repair.device_model}
          </b>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t("fault_desc")}</span>
          <b>{repair.fault_description || "—"}</b>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t("device_condition")}</span>
          <b>{repair.device_condition || "—"}</b>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t("warranty")}</span>
          <b>{warrantyLabel}</b>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t("received_on")}</span>
          <b>{formatDateTime(repair.created_at)}</b>
        </div>
      </Card>

      <Card className="space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-400">{t("service_price")}</span>
          <b>{fmtMoney(repair.service_price)}</b>
        </div>
        {Number(repair.discount || 0) > 0 && (
          <div className="flex justify-between">
            <span className="text-slate-400">{t("discount")}</span>
            <b className="text-emerald-300">− {fmtMoney(repair.discount)}</b>
          </div>
        )}
        {showPartsCost && (
          <div className="flex justify-between">
            <span className="text-slate-400">{t("parts_cost")}</span>
            <b>{fmtMoney(repair.parts_cost)}</b>
          </div>
        )}
        {showPartsCost &&
          ((repair.parts_pay_status ?? "paid") === "credit" ||
            repair.parts_supplier_id) && (
          <div className="flex justify-between">
            <span className="text-slate-400">{t("supplier")}</span>
            <b>
              {repair.parts_supplier_id
                ? (suppliers.find((s) => s.id === repair.parts_supplier_id)
                    ?.name ?? "—")
                : "—"}{" "}
              {(repair.parts_pay_status ?? "paid") === "credit" ? (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300">
                  {t("part_credit")} — {t("part_credit_due")}
                </span>
              ) : (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300">
                  {t("part_cash")} ✓ {t("part_paid")}
                </span>
              )}
            </b>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-slate-400">{t("labour_cost")}</span>
          <b>{fmtMoney(repair.labour_cost)}</b>
        </div>
        {showPartsCost && (
          <div className="flex justify-between">
            <span className="text-slate-400">{t("profit")}</span>
            <b className="text-gold">{fmtMoney(profitOf(repair))}</b>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-slate-400">{t("deposit")}</span>
          <b>{fmtMoney(repair.deposit)}</b>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">{t("remaining")}</span>
          <b className="text-red-400">{fmtMoney(remainingOf(repair))}</b>
        </div>
      </Card>

      <Card className="space-y-3">
        {repair.status !== "cancelled" &&
          repair.status !== "returned" &&
          (repair.status !== "delivered" ||
            remainingOf(repair) > 0 ||
            (Number(repair.parts_cost) > 0 && !partsPaid) ||
            (Number(repair.labour_cost) > 0 && !labourPaid)) && (
            <Btn className="w-full" onClick={deliverDevice}>
              {repair.status === "delivered"
                ? t("settle_account")
                : t("deliver_device")}
            </Btn>
          )}
        <Field label={t("change_status")}>
          <select
            value={optStatus}
            onChange={(e) => changeStatus(e.target.value as RepairStatus)}
          >
            {(repair.status === "returned"
              ? [...ALL_STATUSES, "returned" as RepairStatus]
              : ALL_STATUSES
            ).map((s) => (
              <option key={s} value={s}>
                {lang === "ar" ? STATUS_LABELS[s].ar : STATUS_LABELS[s].en}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Btn onClick={() => setCollectOpen(true)}>
            {t("collect_payment")}
          </Btn>
          {showPartsCost && (
            <Btn
              variant="ghost"
              onClick={() => payCost("parts")}
              disabled={partsPaid || Number(repair.parts_cost) <= 0}
            >
              {partsPaid ? `${t("pay_parts")} ✓` : t("pay_parts")}
            </Btn>
          )}
          <Btn
            variant="ghost"
            onClick={() => payCost("labour")}
            disabled={labourPaid || Number(repair.labour_cost) <= 0}
          >
            {labourPaid ? `${t("pay_labour")} ✓` : t("pay_labour")}
          </Btn>
          <Btn variant="ghost" href={`/shop/maintenance/${repair.id}/edit`}>
            {t("edit_maintenance")}
          </Btn>
        </div>
        <a
          href={waLink(
            repair.customer_phone,
            customerWhatsappMessage(shop.name, repair.code, lang),
          )}
          target="_blank"
          rel="noreferrer"
          className="block rounded-xl bg-emerald-600 py-2.5 text-center text-sm font-bold text-white"
        >
          {t("send_whatsapp")}
        </a>
        {receiptsEnabled && (
          <div className="grid grid-cols-2 gap-2">
            <Btn variant="dark" onClick={() => setReceiptKind("receive")}>
              {t("receipt_receive")}
            </Btn>
            <Btn variant="dark" onClick={() => setReceiptKind("delivery")}>
              {t("receipt_delivery")}
            </Btn>
          </div>
        )}
        {canManage &&
          (repair.status === "new" ||
            repair.status === "in_progress" ||
            repair.status === "ready") && (
            <Btn variant="ghost" className="w-full" onClick={returnDevice}>
              ↩ {t("return_device")}
            </Btn>
          )}
        {canManage && (
          <Btn variant="danger" className="w-full" onClick={deleteRepair}>
            {t("delete_repair")}
          </Btn>
        )}
      </Card>

      {qrEnabled && (
        <Card className="flex flex-col items-center gap-2">
          <div className="text-sm font-bold text-gold">{t("qr_tracking")}</div>
          <QRCode value={trackUrl(repair.code)} size={150} />
          <div className="text-xs text-slate-400" dir="ltr">
            {repair.code}
          </div>
        </Card>
      )}

      {showPartsCost && (
      <Card className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-gold">{t("parts_used")}</h3>
          <Btn variant="ghost" onClick={() => setAddPartOpen(true)}>
            + {t("add_part")}
          </Btn>
        </div>
        {supplierCreditTotal > 0 && (
          <div className="flex justify-between rounded-xl bg-amber-500/10 px-3 py-2 text-sm">
            <span className="text-amber-300">{t("supplier_credit_total")}</span>
            <b className="text-amber-300">{fmtMoney(supplierCreditTotal)}</b>
          </div>
        )}
        {aggregateCredit > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between rounded-xl bg-amber-500/10 px-3 py-2 text-sm">
              <span className="text-amber-300">
                {t("supplier_credit_total_nostock")}
              </span>
              <b className="text-amber-300">{fmtMoney(aggregateCredit)}</b>
            </div>
            <Btn
              variant="ghost"
              className="w-full py-1.5 text-xs"
              onClick={settleAggregate}
            >
              {t("pay_supplier")}
            </Btn>
          </div>
        )}
        {parts.length === 0 ? (
          <p className="text-sm text-slate-400">{t("no_parts")}</p>
        ) : (
          parts.map((p) => {
            const isCredit = (p.pay_status ?? "paid") === "credit";
            return (
              <div
                key={p.id}
                className="space-y-1 rounded-xl border border-line bg-navy2 p-2 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold">
                    {p.name} × {p.qty}
                    {p.supplier_id &&
                      suppliers.find((s) => s.id === p.supplier_id) && (
                        <div className="text-xs font-normal text-slate-400">
                          {t("supplier")}:{" "}
                          {suppliers.find((s) => s.id === p.supplier_id)?.name}
                        </div>
                      )}
                  </div>
                  <Btn variant="danger" onClick={() => removePart(p)}>
                    {t("remove")}
                  </Btn>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-400">
                    {fmtMoney(p.cost)} • {fmtMoney(p.sale_price * p.qty)}
                  </div>
                  {isCredit ? (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300">
                      {t("part_credit")} — {t("part_credit_due")}
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300">
                      {t("part_cash")} ✓ {t("part_paid")}
                    </span>
                  )}
                </div>
                {isCredit && (
                  <Btn
                    variant="ghost"
                    className="w-full py-1.5 text-xs"
                    onClick={() => settlePart(p)}
                  >
                    {t("pay_supplier")}
                  </Btn>
                )}
              </div>
            );
          })
        )}
      </Card>
      )}

      {collectOpen && (
        <Modal title={t("collect_payment")} onClose={() => setCollectOpen(false)}>
          <div className="space-y-3">
            <Field label={t("payment_amount")}>
              <input
                type="number"
                min={0}
                max={remainingOf(repair)}
                value={collectAmount || ""}
                onChange={(e) => setCollectAmount(Number(e.target.value) || 0)}
              />
            </Field>
            <div className="text-sm text-slate-400">
              {t("remaining")}: {fmtMoney(remainingOf(repair))}
            </div>
            <Btn className="w-full" onClick={collectPayment}>
              {t("save")}
            </Btn>
          </div>
        </Modal>
      )}

      {addPartOpen && (
        <Modal title={t("add_part")} onClose={() => setAddPartOpen(false)}>
          <div className="space-y-3">
            {inventoryEnabled && inventory.length > 0 && (
              <Field label={t("choose_parts")}>
                <select
                  value={partItemId}
                  onChange={(e) => setPartItemId(e.target.value)}
                >
                  <option value="">{t("manual_part")}</option>
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({t("available")}: {i.quantity})
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {!partItemId && (
              <>
                <Field label={t("part_name")}>
                  <input
                    value={partName}
                    onChange={(e) => setPartName(e.target.value)}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("cost_price")}>
                    <input
                      type="number"
                      min={0}
                      value={partCost || ""}
                      onChange={(e) => setPartCost(Number(e.target.value) || 0)}
                    />
                  </Field>
                  <Field label={t("sale_price")}>
                    <input
                      type="number"
                      min={0}
                      value={partSale || ""}
                      onChange={(e) => setPartSale(Number(e.target.value) || 0)}
                    />
                  </Field>
                </div>
              </>
            )}
            <Field label={t("qty")}>
              <input
                type="number"
                min={1}
                value={partQty}
                onChange={(e) => setPartQty(Number(e.target.value) || 1)}
              />
            </Field>
            <Field label={t("part_pay_method")}>
              <select
                value={partPayStatus}
                onChange={(e) =>
                  setPartPayStatus(e.target.value as "paid" | "credit")
                }
              >
                <option value="paid">{t("part_cash")}</option>
                <option value="credit">{t("part_credit")}</option>
              </select>
            </Field>
            {suppliers.length > 0 && (
              <Field label={t("supplier")}>
                <select
                  value={partSupplierId}
                  onChange={(e) => setPartSupplierId(e.target.value)}
                >
                  <option value="">{t("no_supplier")}</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Btn className="w-full" onClick={addPart}>
              {t("add")}
            </Btn>
          </div>
        </Modal>
      )}

      {receiptKind && (
        <Receipt
          shop={shop}
          repair={repair}
          kind={receiptKind}
          onClose={() => setReceiptKind(null)}
        />
      )}
    </div>
  );
}
