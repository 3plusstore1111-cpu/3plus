"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { CashAccount, Repair, Supplier } from "@/lib/types";
import { fmtMoney, profitOf, remainingOf, STATUS_LABELS } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  fetchStaff,
  syncCommission,
  type StaffMember,
} from "@/lib/commission";
import { Btn, Card, Field } from "@/components/ui";
import { notifyShop } from "@/lib/notify";
import { confirmCommission } from "@/lib/commission";

const WARRANTY_OPTIONS = [0, 1, 3, 6, 12];

export default function EditRepairClient({
  shopId,
  repair,
  accounts,
  suppliers,
  showPartsCost,
}: {
  shopId: string;
  repair: Repair;
  accounts: CashAccount[];
  suppliers: Supplier[];
  showPartsCost: boolean;
}) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [deviceType, setDeviceType] = useState(repair.device_type);
  const [deviceModel, setDeviceModel] = useState(repair.device_model);
  const [customerName, setCustomerName] = useState(repair.customer_name);
  const [customerPhone, setCustomerPhone] = useState(repair.customer_phone);
  const [contactMethod, setContactMethod] = useState(repair.contact_method);
  const [fault, setFault] = useState(repair.fault_description);
  const [condition, setCondition] = useState(repair.device_condition ?? "");
  const [servicePrice, setServicePrice] = useState(Number(repair.service_price));
  const [discount, setDiscount] = useState(Number(repair.discount ?? 0));
  const [partsCost, setPartsCost] = useState(Number(repair.parts_cost));
  const [partsSupplierId, setPartsSupplierId] = useState(
    repair.parts_supplier_id ?? "",
  );
  const [partsPayStatus, setPartsPayStatus] = useState<"paid" | "credit">(
    repair.parts_pay_status ?? "paid",
  );
  const [labourCost, setLabourCost] = useState(Number(repair.labour_cost));
  const [deposit, setDeposit] = useState(Number(repair.deposit));
  const [depositAccountId, setDepositAccountId] = useState(
    repair.deposit_account_id ?? "",
  );
  const [warranty, setWarranty] = useState(repair.warranty_months);
  const [status, setStatus] = useState(repair.status);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [technicianId, setTechnicianId] = useState(repair.technician_id ?? "");

  useEffect(() => {
    void fetchStaff().then(setStaff);
  }, []);

  async function save() {
    setError("");
    setSaving(true);
    const supabase = createClient();
    const payload = {
        device_type: deviceType.trim(),
        device_model: deviceModel.trim(),
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        contact_method: contactMethod,
        fault_description: fault.trim(),
        device_condition: condition.trim() || null,
        service_price: servicePrice,
        discount,
        parts_cost: partsCost,
        parts_supplier_id: partsSupplierId || null,
        parts_pay_status: partsPayStatus,
        labour_cost: labourCost,
        deposit,
        deposit_account_id: depositAccountId || null,
        warranty_months: warranty,
        status,
        technician_id: technicianId || null,
      };
    let { error } = await supabase
      .from("repairs")
      .update(payload)
      .eq("id", repair.id)
      .eq("shop_id", shopId);
    if (error && /technician_id/.test(error.message)) {
      // تحديث 0010 لم يُشغَّل بعد: نحفظ التعديل بدون الفني
      const { technician_id: _omit, ...withoutTechnician } = payload;
      void _omit;
      ({ error } = await supabase
        .from("repairs")
        .update(withoutTechnician)
        .eq("id", repair.id)
        .eq("shop_id", shopId));
    }
    if (error) {
      setSaving(false);
      setError(t("error_generic"));
      return;
    }
    await syncCommission(supabase, {
      shopId,
      repairId: repair.id,
      staff: staff.find((m) => m.id === technicianId),
      repair: {
        service_price: servicePrice,
        discount,
        parts_cost: partsCost,
        labour_cost: labourCost,
      },
    });
    if (status !== repair.status && status === "delivered") {
      await confirmCommission(supabase, repair.id);
    }
    if (status !== repair.status && (status === "ready" || status === "delivered")) {
      void notifyShop({
        shopId,
        type: status === "ready" ? "repair_ready" : "repair_delivered",
        title: status === "ready" ? "جهاز جاهز للاستلام" : "تم تسليم جهاز",
        body: `${repair.code} — ${deviceType} ${deviceModel} — ${customerName}`,
        repairId: repair.id,
      });
    }
    if (status === "cancelled") {
      await supabase
        .from("employee_commissions")
        .delete()
        .eq("repair_id", repair.id)
        .in("status", ["pending", "confirmed"]);
    }
    setSaving(false);
    router.push(`/shop/maintenance/${repair.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("edit_maintenance")}</h1>
      {error && (
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}
      <Card className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("device_type")}>
            <input value={deviceType} onChange={(e) => setDeviceType(e.target.value)} />
          </Field>
          <Field label={t("device_model")}>
            <input value={deviceModel} onChange={(e) => setDeviceModel(e.target.value)} />
          </Field>
          <Field label={t("customer_name")}>
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          </Field>
          <Field label={t("customer_phone")}>
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} dir="ltr" />
          </Field>
        </div>
        <Field label={t("contact_method")}>
          <select
            value={contactMethod}
            onChange={(e) => setContactMethod(e.target.value as "whatsapp" | "call")}
          >
            <option value="whatsapp">{t("whatsapp")}</option>
            <option value="call">{t("call")}</option>
          </select>
        </Field>
        <Field label={t("fault_desc")}>
          <textarea value={fault} onChange={(e) => setFault(e.target.value)} rows={3} />
        </Field>
        <Field label={t("device_condition")}>
          <input value={condition} onChange={(e) => setCondition(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("service_price")}>
            <input type="number" min={0} value={servicePrice || ""} onChange={(e) => setServicePrice(Number(e.target.value) || 0)} />
          </Field>
          <Field label={t("deposit")}>
            <input type="number" min={0} value={deposit || ""} onChange={(e) => setDeposit(Number(e.target.value) || 0)} />
          </Field>
          <Field label={t("discount")}>
            <input type="number" min={0} value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value) || 0)} />
          </Field>
          {showPartsCost && (
            <Field label={t("parts_cost")}>
              <input type="number" min={0} value={partsCost || ""} onChange={(e) => setPartsCost(Number(e.target.value) || 0)} />
            </Field>
          )}
          <Field label={t("labour_cost")}>
            <input type="number" min={0} value={labourCost || ""} onChange={(e) => setLabourCost(Number(e.target.value) || 0)} />
          </Field>
        </div>
        {showPartsCost && (
        <div className="grid grid-cols-2 gap-3">
          {suppliers.length > 0 && (
            <Field label={t("supplier")}>
              <select value={partsSupplierId} onChange={(e) => setPartsSupplierId(e.target.value)}>
                <option value="">{t("no_supplier")}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label={t("part_pay_method")}>
            <select value={partsPayStatus} onChange={(e) => setPartsPayStatus(e.target.value as "paid" | "credit")}>
              <option value="paid">{t("part_cash")}</option>
              <option value="credit">{t("part_credit")}</option>
            </select>
          </Field>
        </div>
        )}
        <Field label={t("deposit_account")}>
          <select value={depositAccountId} onChange={(e) => setDepositAccountId(e.target.value)}>
            <option value="">{t("none")}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Field>
        {staff.length > 0 && (
          <Field label={t("technician")}>
            <select
              value={technicianId}
              onChange={(e) => setTechnicianId(e.target.value)}
            >
              <option value="">{t("none")}</option>
              {staff.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name || m.email}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label={t("warranty")}>
          <select value={warranty} onChange={(e) => setWarranty(Number(e.target.value))}>
            {WARRANTY_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m === 0 ? t("warranty_none") : m === 1 ? t("warranty_1m") : m === 3 ? t("warranty_3m") : m === 6 ? t("warranty_6m") : t("warranty_1y")}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("status")}>
          <select value={status} onChange={(e) => setStatus(e.target.value as Repair["status"])}>
            {(["new", "in_progress", "ready", "delivered", "cancelled"] as const).map((s) => (
              <option key={s} value={s}>
                {lang === "ar" ? STATUS_LABELS[s].ar : STATUS_LABELS[s].en}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex justify-between rounded-xl bg-navy2 p-3 text-sm">
          {showPartsCost && (
            <span>{t("profit")}: <b className="text-gold">{fmtMoney(profitOf({ service_price: servicePrice, discount, parts_cost: partsCost, labour_cost: labourCost }))}</b></span>
          )}
          <span>{t("remaining")}: <b>{fmtMoney(remainingOf({ service_price: servicePrice, discount, deposit }))}</b></span>
        </div>
        <Btn className="w-full" onClick={save} disabled={saving}>
          {saving ? t("saving") : t("save")}
        </Btn>
      </Card>
    </div>
  );
}
