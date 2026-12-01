"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import type { Ticket } from "@/lib/types";
import { formatDateTime, normalizePhone } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, EmptyState, Field } from "@/components/ui";

const TICKET_STATUS_LABEL: Record<string, "ticket_open" | "ticket_in_progress" | "ticket_answered" | "ticket_closed"> = {
  open: "ticket_open",
  in_progress: "ticket_in_progress",
  answered: "ticket_answered",
  closed: "ticket_closed",
};

export default function SupportClient({
  shopId,
  senderName,
  tickets,
  supportPhone,
  supportWhatsapp,
}: {
  shopId: string;
  senderName: string;
  tickets: Ticket[];
  supportPhone: string | null;
  supportWhatsapp: string | null;
}) {
  const { t } = useLang();
  const router = useRouter();
  const [name, setName] = useState(senderName);
  const [type, setType] = useState("technical");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);

  async function sendTicket() {
    if (!message.trim() || !name.trim()) return;
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase.from("tickets").insert({
      shop_id: shopId,
      sender_name: name.trim(),
      type,
      message: message.trim(),
      status: "open",
    });
    setSaving(false);
    if (error) {
      alert(t("error_generic"));
      return;
    }
    setMessage("");
    setSent(true);
    router.refresh();
  }

  const waNumber = supportWhatsapp ? normalizePhone(supportWhatsapp).replace("+", "") : null;

  return (
    <div className="space-y-4">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-navy2 text-3xl">
          🎧
        </div>
        <div className="mt-2 text-2xl font-black text-gold">3PLUS</div>
        <h1 className="mt-1 text-lg font-black">{t("support_title")}</h1>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {supportPhone ? (
          <a
            href={`tel:${supportPhone}`}
            className="rounded-2xl border border-line bg-card p-4 text-center"
          >
            <div className="text-2xl">📞</div>
            <div className="mt-1 text-sm font-black text-gold">{t("call_us")}</div>
            <div className="text-xs text-slate-400" dir="ltr">{supportPhone}</div>
          </a>
        ) : (
          <div className="rounded-2xl border border-line bg-card p-4 text-center opacity-60">
            <div className="text-2xl">📞</div>
            <div className="mt-1 text-sm font-black text-gold">{t("call_us")}</div>
            <div className="text-xs text-slate-400">{t("support_unavailable")}</div>
          </div>
        )}
        {waNumber ? (
          <a
            href={`https://wa.me/${waNumber}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-2xl border border-line bg-card p-4 text-center"
          >
            <div className="text-2xl">💬</div>
            <div className="mt-1 text-sm font-black text-gold">{t("whatsapp_us")}</div>
            <div className="text-xs text-slate-400" dir="ltr">{supportWhatsapp}</div>
          </a>
        ) : (
          <div className="rounded-2xl border border-line bg-card p-4 text-center opacity-60">
            <div className="text-2xl">💬</div>
            <div className="mt-1 text-sm font-black text-gold">{t("whatsapp_us")}</div>
            <div className="text-xs text-slate-400">{t("support_unavailable")}</div>
          </div>
        )}
      </div>

      <Card className="space-y-3">
        <h2 className="font-black text-gold">{t("send_problem")}</h2>
        {sent && (
          <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            {t("ticket_sent")}
          </div>
        )}
        <Field label={t("your_name")}>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t("problem_type")}>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="technical">{t("prob_technical")}</option>
            <option value="account">{t("prob_account")}</option>
            <option value="feature">{t("prob_feature")}</option>
            <option value="other">{t("prob_other")}</option>
          </select>
        </Field>
        <Field label={t("problem_desc")}>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
          />
        </Field>
        <Btn className="w-full" onClick={sendTicket} disabled={saving}>
          {saving ? t("saving") : t("send")}
        </Btn>
      </Card>

      <Card>
        <h2 className="mb-3 font-black text-gold">{t("my_tickets")}</h2>
        {tickets.length === 0 ? (
          <EmptyState text={t("no_tickets")} />
        ) : (
          <div className="space-y-2">
            {tickets.map((tk) => (
              <div
                key={tk.id}
                className="rounded-xl border border-line bg-navy2 p-3 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <b>{tk.type}</b>
                  <span className="text-xs font-bold text-gold">
                    {t(TICKET_STATUS_LABEL[tk.status] ?? "ticket_open")}
                  </span>
                </div>
                <p className="mt-1 text-slate-300">{tk.message}</p>
                {tk.reply && (
                  <p className="mt-2 rounded-lg bg-navy p-2 text-slate-300">
                    <b className="text-gold">{t("reply_from_support")}: </b>
                    {tk.reply}
                  </p>
                )}
                <div className="mt-1 text-[11px] text-slate-500">
                  {formatDateTime(tk.created_at)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 font-black text-gold">{t("user_guide")}</h2>
        <ul className="list-disc space-y-1 pe-4 text-sm text-slate-300">
          <li>{t("guide_1")}</li>
          <li>{t("guide_2")}</li>
          <li>{t("guide_3")}</li>
          <li>{t("guide_4")}</li>
        </ul>
      </Card>
    </div>
  );
}
