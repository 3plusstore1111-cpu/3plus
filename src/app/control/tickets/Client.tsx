"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import type { Shop, Ticket } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { Badge, Btn, Card, EmptyState, Field } from "@/components/ui";

type TicketStatus = "open" | "answered" | "closed";

export default function TicketsClient({
  tickets,
  shops,
}: {
  tickets: Ticket[];
  shops: Shop[];
}) {
  const { t } = useLang();
  const router = useRouter();
  const [replies, setReplies] = useState<Record<string, string>>(
    Object.fromEntries(tickets.map((tk) => [tk.id, tk.reply ?? ""])),
  );
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const shopName = (id: string | null) => {
    if (!id) return "—";
    return shops.find((s) => s.id === id)?.name ?? t("unknown_shop");
  };

  const statusBadge = (status: string) =>
    status === "closed" ? (
      <Badge color="#94a3b8">{t("ticket_closed")}</Badge>
    ) : status === "answered" ? (
      <Badge color="#22c55e">{t("ticket_answered")}</Badge>
    ) : (
      <Badge color="#f3c545">{t("ticket_open")}</Badge>
    );

  async function saveReply(ticket: Ticket, status: TicketStatus) {
    setError("");
    setMsg("");
    setBusyId(ticket.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("tickets")
        .update({ reply: replies[ticket.id]?.trim() || null, status })
        .eq("id", ticket.id);
      if (error) {
        setError(error.message);
        return;
      }
      setMsg(t("reply_saved"));
      router.refresh();
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("support_tickets")}</h1>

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

      {tickets.length === 0 ? (
        <EmptyState text={t("no_tickets")} />
      ) : (
        <div className="space-y-3">
          {tickets.map((tk) => (
            <Card key={tk.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-black text-slate-100">
                    {tk.sender_name} · {shopName(tk.shop_id)}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {t("type")}: {tk.type} · {formatDateTime(tk.created_at)}
                  </div>
                </div>
                {statusBadge(tk.status)}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">
                {tk.message}
              </p>
              <div className="mt-3 space-y-2">
                <Field label={t("ticket_reply")}>
                  <textarea
                    rows={2}
                    value={replies[tk.id] ?? ""}
                    onChange={(e) =>
                      setReplies({ ...replies, [tk.id]: e.target.value })
                    }
                  />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <Btn
                    onClick={() => saveReply(tk, "answered")}
                    disabled={busyId === tk.id}
                  >
                    {t("mark_answered")}
                  </Btn>
                  <Btn
                    variant="ghost"
                    onClick={() => saveReply(tk, "closed")}
                    disabled={busyId === tk.id}
                  >
                    {t("mark_closed")}
                  </Btn>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
