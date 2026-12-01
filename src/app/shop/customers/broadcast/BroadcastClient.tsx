"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import type { ShopCustomer } from "@/lib/data";
import { fmtMoney, formatDate, waLink } from "@/lib/utils";
import { Btn, Card, EmptyState, Field, StatCard } from "@/components/ui";

/**
 * الرسائل الجماعية — داخل قسم العملاء.
 * الإرسال عبر روابط wa.me جاهزة: يفتح واتساب برسالة جاهزة لكل عميل
 * محدد، واحدًا بعد الآخر، لأن الإرسال التلقائي الكامل يحتاج
 * WhatsApp Business API (موضّح في دليل الاستخدام أسفل الشاشة).
 */
export default function BroadcastClient({
  customers,
  shopName,
  enabled,
}: {
  customers: ShopCustomer[];
  shopName: string;
  enabled: boolean;
}) {
  const { t } = useLang();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const [hint, setHint] = useState("");
  const [sentKeys, setSentKeys] = useState<string[]>([]);
  const [done, setDone] = useState(false);

  // عملاء بلا رقم لا يمكن مراسلتهم واتساب — يُستبعدون من الإرسال
  const withPhone = useMemo(
    () => customers.filter((c) => (c.customer_phone || "").trim() !== ""),
    [customers],
  );

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return withPhone;
    return withPhone.filter((c) =>
      [c.customer_name, c.customer_phone, c.last_device || ""]
        .join(" ")
        .toLowerCase()
        .includes(s),
    );
  }, [withPhone, search]);

  const selectedList = useMemo(
    () => withPhone.filter((c) => selected.has(c.customer_key)),
    [withPhone, selected],
  );
  const nextToSend = selectedList.find((c) => !sentKeys.includes(c.customer_key));
  const allSelected =
    filtered.length > 0 && filtered.every((c) => selected.has(c.customer_key));

  function toggleAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) filtered.forEach((c) => next.delete(c.customer_key));
      else filtered.forEach((c) => next.add(c.customer_key));
      return next;
    });
  }

  function toggleOne(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function personalize(msg: string, c: ShopCustomer) {
    return msg
      .replaceAll("{shop}", shopName)
      .replaceAll("{name}", c.customer_name || "");
  }

  function openFor(c: ShopCustomer) {
    window.open(
      waLink(c.customer_phone || "", personalize(message, c)),
      "_blank",
    );
  }

  function startSending() {
    if (selectedList.length === 0) {
      setHint(t("choose_customers_first"));
      return;
    }
    if (!message.trim()) {
      setHint(t("write_message_first"));
      return;
    }
    setHint("");
    setDone(false);
    const first = selectedList[0];
    openFor(first);
    setSentKeys([first.customer_key]);
    if (selectedList.length === 1) setDone(true);
  }

  function sendNext() {
    if (!nextToSend) return;
    openFor(nextToSend);
    const keys = [...sentKeys, nextToSend.customer_key];
    setSentKeys(keys);
    if (keys.length >= selectedList.length) setDone(true);
  }

  function applyTemplate(text: string) {
    setMessage(text.replaceAll("{shop}", shopName));
  }

  if (!enabled) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-black text-gold">{t("broadcast")}</h1>
        <EmptyState text={t("feature_disabled")} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-black text-gold">{t("broadcast")}</h1>
        <Link href="/shop/customers" className="text-sm font-bold text-gold">
          {t("back")}
        </Link>
      </div>
      <p className="text-sm text-slate-400">{t("broadcast_desc")}</p>

      <div className="grid grid-cols-2 gap-2">
        <StatCard label={t("total_customers")} value={withPhone.length} />
        <StatCard
          label={t("selected")}
          value={selectedList.length}
          color="#22c55e"
        />
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t("search_placeholder")}
        className="w-full"
      />

      {withPhone.length === 0 ? (
        <EmptyState text={t("no_data")} />
      ) : (
        <>
          <div className="flex items-center justify-between">
            <Btn variant="ghost" onClick={toggleAll}>
              {allSelected ? t("deselect_all") : t("select_all")}
            </Btn>
            {sentKeys.length > 0 && !done && (
              <span className="text-xs font-bold text-emerald-400">
                {t("sent_progress")} {sentKeys.length}/{selectedList.length}
              </span>
            )}
            {done && (
              <span className="text-xs font-bold text-emerald-400">
                {t("all_sent")}
              </span>
            )}
          </div>

          <div className="space-y-2">
            {filtered.map((c) => {
              const checked = selected.has(c.customer_key);
              const isSent = sentKeys.includes(c.customer_key);
              return (
                <Card
                  key={c.customer_key}
                  className={checked ? "border-gold/60" : ""}
                >
                  <button
                    type="button"
                    className="flex w-full items-start gap-3 text-start"
                    onClick={() => toggleOne(c.customer_key)}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      readOnly
                      className="mt-1 h-5 w-5 shrink-0"
                      style={{ width: "1.25rem" }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold">
                          {c.customer_name}
                        </span>
                        {isSent && (
                          <span className="shrink-0 rounded-full bg-emerald-600/20 px-2 py-0.5 text-[11px] font-bold text-emerald-400">
                            ✓
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400" dir="ltr">
                        {c.customer_phone}
                      </div>
                      <div className="mt-1 flex justify-between text-xs text-slate-400">
                        <span>
                          {t("visits_count")}:{" "}
                          <b className="text-slate-200">{c.visits}</b>
                          {" • "}
                          {t("last_visit")}: {formatDate(c.last_visit)}
                        </span>
                        <span>
                          {t("total_paid")}:{" "}
                          <b className="text-emerald-400">
                            {fmtMoney(c.total_paid)}
                          </b>
                        </span>
                      </div>
                      {c.last_device && (
                        <div className="truncate text-xs text-slate-500">
                          {c.last_device}
                        </div>
                      )}
                    </div>
                  </button>
                </Card>
              );
            })}
            {filtered.length === 0 && (
              <EmptyState text={t("no_customer_found")} />
            )}
          </div>
        </>
      )}

      <Card className="space-y-3">
        <div className="text-sm font-bold text-gold">
          {t("message_templates")}
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn
            variant="ghost"
            onClick={() => applyTemplate(t("template_discount_text"))}
          >
            {t("template_discount")}
          </Btn>
          <Btn
            variant="ghost"
            onClick={() => applyTemplate(t("template_offer_text"))}
          >
            {t("template_offer")}
          </Btn>
          <Btn
            variant="ghost"
            onClick={() => applyTemplate(t("template_reminder_text"))}
          >
            {t("template_reminder")}
          </Btn>
        </div>
        <Field label={t("message_text")}>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("message_placeholder")}
            rows={4}
            className="w-full"
          />
        </Field>
        {hint && <p className="text-sm font-bold text-red-400">{hint}</p>}
        {done ? (
          <Btn
            className="w-full"
            onClick={() => {
              setSentKeys([]);
              setDone(false);
            }}
          >
            {t("send_whatsapp_bulk")}
          </Btn>
        ) : nextToSend && sentKeys.length > 0 ? (
          <Btn className="w-full" onClick={sendNext}>
            {t("send_next")} ({sentKeys.length + 1}/{selectedList.length})
          </Btn>
        ) : (
          <Btn className="w-full" onClick={startSending}>
            {t("send_whatsapp_bulk")} ({selectedList.length})
          </Btn>
        )}
      </Card>

      <Card>
        <div className="mb-2 text-sm font-bold text-gold">
          {t("broadcast_howto")}
        </div>
        <ol className="list-decimal space-y-1 ps-5 text-sm leading-relaxed text-slate-300">
          <li>{t("broadcast_howto_1")}</li>
          <li>{t("broadcast_howto_2")}</li>
          <li>{t("broadcast_howto_3")}</li>
        </ol>
      </Card>
    </div>
  );
}
