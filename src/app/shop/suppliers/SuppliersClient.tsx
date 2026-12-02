"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { Supplier } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, EmptyState, Field, Modal } from "@/components/ui";

export default function SuppliersClient({
  shopId,
  suppliers,
  enabled,
}: {
  shopId: string;
  suppliers: Supplier[];
  enabled: boolean;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState("");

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
    if (!window.confirm(t("confirm_delete"))) return;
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
        <h1 className="text-xl font-black text-gold">{t("suppliers")}</h1>
        <Btn onClick={openAdd}>+ {t("add_supplier")}</Btn>
      </div>
      {msg && (
        <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          {msg}
        </div>
      )}
      {suppliers.length === 0 ? (
        <EmptyState text={t("no_suppliers")} />
      ) : (
        <div className="space-y-2">
          {suppliers.map((s) => (
            <Card key={s.id} className="space-y-1">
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
                <div className="flex gap-1">
                  <Btn variant="ghost" onClick={() => openEdit(s)}>
                    {t("edit")}
                  </Btn>
                  <Btn variant="danger" onClick={() => removeItem(s)}>
                    {t("delete")}
                  </Btn>
                </div>
              </div>
            </Card>
          ))}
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
    </div>
  );
}
