"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { InventoryItem } from "@/lib/types";
import { fmtMoney } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, EmptyState, Field, Modal } from "@/components/ui";

export default function InventoryClient({
  shopId,
  items,
  enabled,
  showPartsCost,
}: {
  shopId: string;
  items: InventoryItem[];
  enabled: boolean;
  showPartsCost: boolean;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [cost, setCost] = useState(0);
  const [sale, setSale] = useState(0);
  const [qty, setQty] = useState(0);
  const [threshold, setThreshold] = useState(2);
  const [msg, setMsg] = useState("");

  const lowStock = useMemo(
    () => items.filter((i) => Number(i.quantity) <= Number(i.low_stock_threshold)),
    [items],
  );

  function openAdd() {
    setEditing(null);
    setName("");
    setCode("");
    setCost(0);
    setSale(0);
    setQty(0);
    setThreshold(2);
    setFormOpen(true);
  }

  function openEdit(item: InventoryItem) {
    setEditing(item);
    setName(item.name);
    setCode(item.code ?? "");
    setCost(Number(item.cost_price));
    setSale(Number(item.sale_price));
    setQty(Number(item.quantity));
    setThreshold(Number(item.low_stock_threshold));
    setFormOpen(true);
  }

  async function save() {
    if (!name.trim()) return;
    const supabase = createClient();
    const payload = {
      shop_id: shopId,
      name: name.trim(),
      code: code.trim() || null,
      cost_price: cost,
      sale_price: sale,
      quantity: qty,
      low_stock_threshold: threshold,
    };
    const { error } = editing
      ? await supabase.from("inventory_items").update(payload).eq("id", editing.id)
      : await supabase.from("inventory_items").insert(payload);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setFormOpen(false);
    setMsg(t("item_saved"));
    router.refresh();
  }

  async function removeItem(item: InventoryItem) {
    if (!window.confirm(t("confirm_delete"))) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("inventory_items")
      .delete()
      .eq("id", item.id);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setMsg(t("item_deleted"));
    router.refresh();
  }

  async function updateQty(item: InventoryItem, newQty: number) {
    const supabase = createClient();
    const { error } = await supabase
      .from("inventory_items")
      .update({ quantity: Math.max(0, newQty) })
      .eq("id", item.id);
    if (error) alert(t("error_generic"));
    else router.refresh();
  }

  if (!enabled) {
    return (
      <Card>
        <EmptyState text={t("feature_disabled")} />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-gold">{t("inventory")}</h1>
        <Btn onClick={openAdd}>+ {t("add_item")}</Btn>
      </div>
      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}
      {lowStock.length > 0 && (
        <Card className="border-amber-500/60">
          <div className="mb-2 font-black text-amber-400">
            ⚠ {t("low_stock_alert")} ({lowStock.length})
          </div>
          <div className="space-y-1 text-sm text-slate-300">
            {lowStock.map((i) => (
              <div key={i.id} className="flex justify-between">
                <span>{i.name}</span>
                <b className="text-amber-400">{i.quantity}</b>
              </div>
            ))}
          </div>
        </Card>
      )}
      {items.length === 0 ? (
        <EmptyState text={t("no_data")} />
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const low = Number(item.quantity) <= Number(item.low_stock_threshold);
            return (
              <Card key={item.id} className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black">
                      {item.name}
                      {low && (
                        <span className="ms-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                          {t("low_stock")}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {item.code ? `${t("item_code")}: ${item.code} • ` : ""}
                      {showPartsCost &&
                        `${t("cost_price")}: ${fmtMoney(item.cost_price)} • `}
                      {t("sale_price")}: {fmtMoney(item.sale_price)}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Btn variant="ghost" onClick={() => openEdit(item)}>
                      {t("edit")}
                    </Btn>
                    <Btn variant="danger" onClick={() => removeItem(item)}>
                      {t("delete")}
                    </Btn>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-slate-400">{t("quantity")}:</span>
                  <input
                    type="number"
                    min={0}
                    defaultValue={item.quantity}
                    key={item.id + ":" + item.quantity}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (v !== Number(item.quantity)) updateQty(item, v);
                    }}
                    className="w-24 text-center"
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {formOpen && (
        <Modal
          title={editing ? t("edit") : t("add_item")}
          onClose={() => setFormOpen(false)}
        >
          <div className="space-y-3">
            <Field label={t("item_name")}>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t("item_code")}>
              <input value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              {showPartsCost && (
                <Field label={t("cost_price")}>
                  <input type="number" min={0} value={cost || ""} onChange={(e) => setCost(Number(e.target.value) || 0)} />
                </Field>
              )}
              <Field label={t("sale_price")}>
                <input type="number" min={0} value={sale || ""} onChange={(e) => setSale(Number(e.target.value) || 0)} />
              </Field>
              <Field label={t("quantity")}>
                <input type="number" min={0} value={qty || ""} onChange={(e) => setQty(Number(e.target.value) || 0)} />
              </Field>
              <Field label={t("low_stock")}>
                <input type="number" min={0} value={threshold || ""} onChange={(e) => setThreshold(Number(e.target.value) || 0)} />
              </Field>
            </div>
            <Btn className="w-full" onClick={save}>
              {t("save")}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
