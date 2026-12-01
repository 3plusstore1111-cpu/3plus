"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import type { Shop } from "@/lib/types";
import { daysLeft, formatDate, todayISO } from "@/lib/utils";
import { Badge, Btn, Card, EmptyState, Field, Modal } from "@/components/ui";

export default function ShopsClient({ shops }: { shops: Shop[] }) {
  const { t } = useLang();
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [days, setDays] = useState(30);
  const [editingEnd, setEditingEnd] = useState<Shop | null>(null);
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function addShop(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    setBusy(true);
    try {
      const supabase = createClient();
      const end = new Date(todayISO());
      end.setDate(end.getDate() + Number(days || 0));
      const endISO = end.toISOString().slice(0, 10);
      const { data: shop, error: shopError } = await supabase
        .from("shops")
        .insert({
          name: name.trim(),
          phone: phone.trim() || null,
          owner_email: ownerEmail.trim() || null,
          is_active: true,
          features: {},
          colors: { primary: "#f3c545" },
          template: "big-cards",
          subscription_end_date: endISO,
          subscription_status: "active",
        })
        .select()
        .single();
      if (shopError || !shop) {
        setError(shopError?.message || t("error_generic"));
        return;
      }
      // حساب نقدية افتراضي (الدرج) لكل محل جديد
      const { error: accError } = await supabase.from("cash_accounts").insert({
        shop_id: shop.id,
        name: t("drawer"),
        opening_balance: 0,
        is_default: true,
      });
      if (accError) {
        setError(accError.message);
        return;
      }
      setMsg(t("shop_added"));
      setName("");
      setPhone("");
      setOwnerEmail("");
      setDays(30);
      setShowForm(false);
      router.refresh();
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(shop: Shop) {
    setError("");
    const supabase = createClient();
    const { error } = await supabase
      .from("shops")
      .update({ is_active: !shop.is_active })
      .eq("id", shop.id);
    if (error) setError(error.message);
    else router.refresh();
  }

  async function saveEndDate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEnd || !endDate) return;
    setError("");
    const supabase = createClient();
    const left = daysLeft(endDate);
    const status = left !== null && left < 0 ? "expired" : "active";
    const { error } = await supabase
      .from("shops")
      .update({ subscription_end_date: endDate, subscription_status: status })
      .eq("id", editingEnd.id);
    if (error) {
      setError(error.message);
      return;
    }
    setEditingEnd(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-gold">{t("manage_shops")}</h1>
        <Btn onClick={() => setShowForm(true)}>{t("add_trial_shop")}</Btn>
      </div>

      {msg && (
        <p className="rounded-xl border border-ok/50 bg-ok/10 px-3 py-2 text-sm text-green-300">
          {msg}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {showForm && (
        <Card>
          <form onSubmit={addShop} className="space-y-3">
            <Field label={t("shop_name")}>
              <input required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t("shop_phone")}>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label={t("owner_email")}>
              <input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label={t("subscription_days")}>
              <input
                type="number"
                min={1}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              />
            </Field>
            <div className="flex gap-2">
              <Btn type="submit" disabled={busy} className="flex-1">
                {busy ? t("loading") : t("add_shop")}
              </Btn>
              <Btn variant="ghost" onClick={() => setShowForm(false)}>
                {t("cancel")}
              </Btn>
            </div>
          </form>
        </Card>
      )}

      {shops.length === 0 ? (
        <EmptyState text={t("no_shops")} />
      ) : (
        <div className="space-y-3">
          {shops.map((s) => {
            const left = daysLeft(s.subscription_end_date);
            const isExpired =
              s.subscription_status === "expired" || (left !== null && left < 0);
            return (
              <Card key={s.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-slate-100">{s.name}</div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {s.phone ?? ""} {s.owner_email ? `· ${s.owner_email}` : ""}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {t("subscription_end")}{" "}
                      {s.subscription_end_date
                        ? formatDate(s.subscription_end_date)
                        : t("not_set")}
                      {left !== null && ` · ${t("days_left")} ${left}`}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Badge color={s.is_active ? "#22c55e" : "#ef4444"}>
                      {s.is_active ? t("active") : t("suspended")}
                    </Badge>
                    {isExpired && <Badge color="#ef4444">{t("expired")}</Badge>}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Btn
                    variant={s.is_active ? "danger" : "gold"}
                    onClick={() => toggleActive(s)}
                  >
                    {s.is_active ? t("suspend") : t("activate")}
                  </Btn>
                  <Btn
                    variant="ghost"
                    onClick={() => {
                      setEditingEnd(s);
                      setEndDate(s.subscription_end_date ?? todayISO());
                    }}
                  >
                    {t("edit_end_date")}
                  </Btn>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {editingEnd && (
        <Modal title={t("edit_end_date")} onClose={() => setEditingEnd(null)}>
          <form onSubmit={saveEndDate} className="space-y-3">
            <p className="text-sm font-bold text-slate-200">{editingEnd.name}</p>
            <Field label={t("end_date")}>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Field>
            <Btn type="submit" className="w-full">
              {t("save")}
            </Btn>
          </form>
        </Modal>
      )}
    </div>
  );
}
