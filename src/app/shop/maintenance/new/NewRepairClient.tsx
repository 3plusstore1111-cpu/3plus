"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { CashAccount, InventoryItem, Shop, Supplier } from "@/lib/types";
import { cn, customerWhatsappMessage, fmtMoney, genRepairCode, profitOf, remainingOf, waLink } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { notifyShop } from "@/lib/notify";
import {
  fetchStaff,
  syncCommission,
  type StaffMember,
} from "@/lib/commission";
import { Btn, Card, Field } from "@/components/ui";
import Receipt from "@/components/Receipt";

interface PickedItem {
  item: InventoryItem;
  qty: number;
  /** 'paid' = كاش، 'credit' = آجل للمورد */
  pay_status: "paid" | "credit";
  /** المورد الذي جاءت منه القطعة (اختياري) */
  supplier_id: string | null;
}

const WARRANTY_OPTIONS = [0, 1, 3, 6, 12];

export default function NewRepairClient({
  shop,
  accounts,
  inventory,
  suppliers,
  inventoryEnabled,
  showPartsCost,
}: {
  shop: Shop;
  accounts: CashAccount[];
  inventory: InventoryItem[];
  suppliers: Supplier[];
  inventoryEnabled: boolean;
  showPartsCost: boolean;
}) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [deviceType, setDeviceType] = useState("");
  const [deviceModel, setDeviceModel] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [contactMethod, setContactMethod] = useState<"whatsapp" | "call">("whatsapp");
  const [fault, setFault] = useState("");
  const [condition, setCondition] = useState("");
  const [servicePrice, setServicePrice] = useState(0);
  const [discount, setDiscount] = useState(0);
  const [partsCost, setPartsCost] = useState(0);
  /** مورد قطعة الغيار المشتراة وقتها بدون مخزون (اختياري) */
  const [partsSupplierId, setPartsSupplierId] = useState("");
  /** كاش أم آجل للمورد — لتكلفة القطع الإجمالية */
  const [partsPayStatus, setPartsPayStatus] = useState<"paid" | "credit">("paid");
  const [labourCost, setLabourCost] = useState(0);
  const [deposit, setDeposit] = useState(0);
  const [depositAccountId, setDepositAccountId] = useState(
    accounts.find((a) => a.is_default)?.id ?? accounts[0]?.id ?? "",
  );
  const [warranty, setWarranty] = useState(0);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [technicianId, setTechnicianId] = useState("");

  useEffect(() => {
    void (async () => {
      const list = await fetchStaff();
      setStaff(list);
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user && list.some((m) => m.id === user.id)) {
        setTechnicianId(user.id);
      }
    })();
  }, []);
  const [picked, setPicked] = useState<PickedItem[]>([]);
  const [savedRepair, setSavedRepair] = useState<{
    repair: Parameters<typeof Receipt>[0]["repair"];
  } | null>(null);

  const pickedCost = useMemo(
    () => picked.reduce((s, p) => s + Number(p.item.cost_price) * p.qty, 0),
    [picked],
  );

  function addPicked(item: InventoryItem) {
    setPicked((prev) => {
      const ex = prev.find((p) => p.item.id === item.id);
      if (ex) {
        if (ex.qty + 1 > item.quantity) {
          setError(t("insufficient_stock"));
          return prev;
        }
        return prev.map((p) =>
          p.item.id === item.id ? { ...p, qty: p.qty + 1 } : p,
        );
      }
      if (item.quantity < 1) {
        setError(t("insufficient_stock"));
        return prev;
      }
      return [...prev, { item, qty: 1, pay_status: "paid", supplier_id: null }];
    });
    setPartsCost((c) => c + Number(item.cost_price));
  }

  function setPickedPayStatus(id: string, pay_status: "paid" | "credit") {
    setPicked((prev) =>
      prev.map((p) => (p.item.id === id ? { ...p, pay_status } : p)),
    );
  }

  function setPickedSupplier(id: string, supplier_id: string | null) {
    setPicked((prev) =>
      prev.map((p) => (p.item.id === id ? { ...p, supplier_id } : p)),
    );
  }

  function setPickedQty(id: string, qty: number) {
    setPicked((prev) =>
      prev
        .map((p) => {
          if (p.item.id !== id) return p;
          const q = Math.max(0, Math.min(qty, p.item.quantity));
          return { ...p, qty: q };
        })
        .filter((p) => p.qty > 0),
    );
  }

  const profit = profitOf({ service_price: servicePrice, discount, parts_cost: partsCost, labour_cost: labourCost });
  const remaining = remainingOf({ service_price: servicePrice, discount, deposit });

  async function save() {
    setError("");
    if (!deviceType.trim() || !customerName.trim() || !customerPhone.trim()) {
      setError(t("error_generic"));
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const code = genRepairCode();
      const repairPayload = {
          shop_id: shop.id,
          code,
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
          status: "new",
          warranty_months: warranty,
          technician_id: technicianId || null,
          created_by: user?.id ?? null,
        };
      let { data: repair, error: rErr } = await supabase
        .from("repairs")
        .insert(repairPayload)
        .select()
        .single();
      if (rErr && /technician_id/.test(rErr.message)) {
        // تحديث قاعدة البيانات 0010 لم يُشغَّل بعد: نحفظ الصيانة
        // بدون الفني بدل أن يفشل التسجيل كله
        const { technician_id: _omit, ...withoutTechnician } = repairPayload;
        void _omit;
        ({ data: repair, error: rErr } = await supabase
          .from("repairs")
          .insert(withoutTechnician)
          .select()
          .single());
      }
      if (rErr || !repair) throw rErr ?? new Error("insert failed");

      if (deposit > 0) {
        await supabase.from("transactions").insert({
          shop_id: shop.id,
          cash_account_id: depositAccountId || null,
          type: "income",
          amount: deposit,
          description: `${t("deposit")} — ${code}`,
          repair_id: repair.id,
        });
      }

      for (const p of picked) {
        await supabase
          .from("repair_parts")
          .insert({
            repair_id: repair.id,
            inventory_item_id: p.item.id,
            name: p.item.name,
            cost: p.item.cost_price,
            sale_price: p.item.sale_price,
            qty: p.qty,
            pay_status: p.pay_status,
            supplier_id: p.supplier_id,
          })
          .select()
          .single();
        await supabase
          .from("inventory_items")
          .update({ quantity: p.item.quantity - p.qty })
          .eq("id", p.item.id);
      }

      await supabase.from("activity_log").insert({
        shop_id: shop.id,
        action: "add_repair",
        details: `${code} — ${deviceType} ${deviceModel}`,
      });

      await syncCommission(supabase, {
        shopId: shop.id,
        repairId: repair.id,
        staff: staff.find((m) => m.id === technicianId),
        repair: {
          service_price: servicePrice,
          discount,
          parts_cost: partsCost,
          labour_cost: labourCost,
        },
      });
      void notifyShop({
        shopId: shop.id,
        type: "repair_created",
        title: "جهاز جديد اتسجل",
        body: `${code} — ${deviceType} ${deviceModel} — ${customerName}`,
        repairId: repair.id,
      });

      setSavedRepair({ repair });
      router.refresh();
    } catch (e) {
      console.error(e);
      setError(t("error_generic"));
    } finally {
      setSaving(false);
    }
  }

  const steps = [t("step_device"), t("step_customer"), t("step_fault")];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("add_maintenance")}</h1>

      <div className="flex gap-2">
        {steps.map((s, i) => (
          <button
            key={s}
            type="button"
            onClick={() => setStep(i)}
            className={cn(
              "flex-1 rounded-xl border px-2 py-2 text-xs font-bold",
              step === i
                ? "border-gold bg-gold text-[#0b1220]"
                : "border-line bg-navy2 text-slate-300",
            )}
          >
            {i + 1}. {s}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {step === 0 && (
        <Card className="space-y-3">
          <Field label={t("device_type")}>
            <input
              value={deviceType}
              onChange={(e) => setDeviceType(e.target.value)}
              placeholder={lang === "ar" ? "مثال: سامسونج / آيفون" : "e.g. Samsung / iPhone"}
            />
          </Field>
          <Field label={t("device_model")}>
            <input
              value={deviceModel}
              onChange={(e) => setDeviceModel(e.target.value)}
            />
          </Field>
          <Field label={t("device_condition")}>
            <input
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
            />
          </Field>
        </Card>
      )}

      {step === 1 && (
        <Card className="space-y-3">
          <Field label={t("customer_name")}>
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </Field>
          <Field label={t("customer_phone")}>
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              inputMode="tel"
              dir="ltr"
            />
          </Field>
          <Field label={t("contact_method")}>
            <select
              value={contactMethod}
              onChange={(e) =>
                setContactMethod(e.target.value as "whatsapp" | "call")
              }
            >
              <option value="whatsapp">{t("whatsapp")}</option>
              <option value="call">{t("call")}</option>
            </select>
          </Field>
        </Card>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <Card className="space-y-3">
            <Field label={t("fault_desc")}>
              <textarea
                value={fault}
                onChange={(e) => setFault(e.target.value)}
                rows={3}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("service_price")}>
                <input
                  type="number"
                  min={0}
                  value={servicePrice || ""}
                  onChange={(e) => setServicePrice(Number(e.target.value) || 0)}
                />
              </Field>
              <Field label={t("deposit")}>
                <input
                  type="number"
                  min={0}
                  value={deposit || ""}
                  onChange={(e) => setDeposit(Number(e.target.value) || 0)}
                />
              </Field>
              <Field label={t("discount")}>
                <input
                  type="number"
                  min={0}
                  value={discount || ""}
                  onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                />
              </Field>
              {showPartsCost && (
                <Field label={t("parts_cost")}>
                  <input
                    type="number"
                    min={0}
                    value={partsCost || ""}
                    onChange={(e) => setPartsCost(Number(e.target.value) || 0)}
                  />
                </Field>
              )}
              <Field label={t("labour_cost")}>
                <input
                  type="number"
                  min={0}
                  value={labourCost || ""}
                  onChange={(e) => setLabourCost(Number(e.target.value) || 0)}
                />
              </Field>
            </div>
            {showPartsCost && (
            <div className="grid grid-cols-2 gap-3">
              {suppliers.length > 0 && (
                <Field label={t("supplier")}>
                  <select
                    value={partsSupplierId}
                    onChange={(e) => setPartsSupplierId(e.target.value)}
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
              <Field label={t("part_pay_method")}>
                <select
                  value={partsPayStatus}
                  onChange={(e) =>
                    setPartsPayStatus(e.target.value as "paid" | "credit")
                  }
                >
                  <option value="paid">{t("part_cash")}</option>
                  <option value="credit">{t("part_credit")}</option>
                </select>
              </Field>
            </div>
            )}
            <Field label={t("deposit_account")}>
              <select
                value={depositAccountId}
                onChange={(e) => setDepositAccountId(e.target.value)}
              >
                <option value="">{t("none")}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("warranty")}>
              <select
                value={warranty}
                onChange={(e) => setWarranty(Number(e.target.value))}
              >
                {WARRANTY_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m === 0
                      ? t("warranty_none")
                      : m === 1
                        ? t("warranty_1m")
                        : m === 3
                          ? t("warranty_3m")
                          : m === 6
                            ? t("warranty_6m")
                            : t("warranty_1y")}
                  </option>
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
            <div className="flex justify-between rounded-xl bg-navy2 p-3 text-sm">
              {showPartsCost && (
                <span>
                  {t("profit")}: <b className="text-gold">{fmtMoney(profit)}</b>
                </span>
              )}
              <span>
                {t("remaining")}: <b>{fmtMoney(remaining)}</b>
              </span>
            </div>
          </Card>

          {inventoryEnabled && showPartsCost && (
            <Card className="space-y-3">
              <h3 className="font-black text-gold">{t("choose_parts")}</h3>
              {inventory.length === 0 ? (
                <p className="text-sm text-slate-400">{t("no_data")}</p>
              ) : (
                <div className="space-y-2">
                  {inventory.map((item) => {
                    const p = picked.find((x) => x.item.id === item.id);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-line bg-navy2 p-2"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold">
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-400">
                            {fmtMoney(item.cost_price)} • {t("available")}:{" "}
                            {item.quantity}
                          </div>
                        </div>
                        {p ? (
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <input
                              type="number"
                              min={0}
                              max={item.quantity}
                              value={p.qty}
                              onChange={(e) =>
                                setPickedQty(item.id, Number(e.target.value) || 0)
                              }
                              className="w-20 text-center"
                            />
                            <select
                              value={p.pay_status}
                              onChange={(e) =>
                                setPickedPayStatus(
                                  item.id,
                                  e.target.value as "paid" | "credit",
                                )
                              }
                              className="w-24 py-1 text-center text-xs"
                              aria-label={t("part_pay_method")}
                            >
                              <option value="paid">{t("part_cash")}</option>
                              <option value="credit">{t("part_credit")}</option>
                            </select>
                            {suppliers.length > 0 && (
                              <select
                                value={p.supplier_id ?? ""}
                                onChange={(e) =>
                                  setPickedSupplier(
                                    item.id,
                                    e.target.value || null,
                                  )
                                }
                                className="w-24 py-1 text-center text-xs"
                                aria-label={t("supplier")}
                              >
                                <option value="">{t("no_supplier")}</option>
                                {suppliers.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                        ) : (
                          <Btn
                            variant="ghost"
                            onClick={() => addPicked(item)}
                            disabled={item.quantity < 1}
                          >
                            {t("add")}
                          </Btn>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {picked.length > 0 && (
                <div className="text-sm text-slate-300">
                  {t("parts_cost")}: {fmtMoney(pickedCost)}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      <div className="flex gap-2">
        {step > 0 && (
          <Btn variant="ghost" className="flex-1" onClick={() => setStep(step - 1)}>
            {t("prev_step")}
          </Btn>
        )}
        {step < 2 ? (
          <Btn className="flex-1" onClick={() => setStep(step + 1)}>
            {t("next_step")}
          </Btn>
        ) : (
          <Btn className="flex-1" onClick={save} disabled={saving}>
            {saving ? t("saving") : t("save_repair")}
          </Btn>
        )}
      </div>

      {savedRepair && (
        <>
          <Receipt
            shop={shop}
            repair={savedRepair.repair}
            kind="receive"
            onClose={() => router.push("/shop/maintenance")}
          />
          <div className="fixed inset-x-0 bottom-24 z-50 mx-auto w-full max-w-md px-3">
            <a
              href={waLink(
                customerPhone,
                customerWhatsappMessage(shop.name, savedRepair.repair.code, lang),
              )}
              target="_blank"
              rel="noreferrer"
              className="block rounded-xl bg-emerald-600 py-3 text-center text-sm font-bold text-white"
            >
              {t("send_whatsapp")}
            </a>
          </div>
        </>
      )}
    </div>
  );
}
