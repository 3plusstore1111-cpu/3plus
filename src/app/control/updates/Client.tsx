"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import { Btn, Card, Field } from "@/components/ui";

export default function UpdatesClient({
  initialPhone,
  initialWhatsapp,
}: {
  initialPhone: string;
  initialWhatsapp: string;
}) {
  const { t } = useLang();
  const [phone, setPhone] = useState(initialPhone);
  const [whatsapp, setWhatsapp] = useState(initialWhatsapp);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("app_settings").upsert([
        { key: "support_phone", value: { value: phone.trim() } },
        { key: "support_whatsapp", value: { value: whatsapp.trim() } },
      ]);
      if (error) {
        setError(error.message);
        return;
      }
      setMsg(t("support_saved"));
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("updates_support")}</h1>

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

      <Card>
        <form onSubmit={save} className="space-y-3">
          <Field label={t("support_phone")}>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              dir="ltr"
              placeholder="01xxxxxxxxx"
            />
          </Field>
          <Field label={t("support_whatsapp")}>
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              dir="ltr"
              placeholder="01xxxxxxxxx"
            />
          </Field>
          <Btn type="submit" disabled={busy} className="w-full">
            {busy ? t("loading") : t("save")}
          </Btn>
        </form>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          {t("support_numbers_note")}
        </p>
      </Card>
    </div>
  );
}
