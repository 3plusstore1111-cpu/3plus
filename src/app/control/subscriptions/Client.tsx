"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import type { Shop, Subscription } from "@/lib/types";
import { daysLeft, formatDate, todayISO } from "@/lib/utils";
import { Badge, Btn, Card, EmptyState } from "@/components/ui";

const MONTH_OPTIONS = [1, 3, 6, 12] as const;

export default function SubscriptionsClient({
  shops,
  subs,
}: {
  shops: Shop[];
  subs: Subscription[];
}) {
  const { t } = useLang();
  const router = useRouter();
  const [months, setMonths] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const latestSub = (shopId: string) =>
    subs
      .filter((s) => s.shop_id === shopId)
      .sort((a, b) => (a.end_date < b.end_date ? 1 : -1))[0];

  async function extend(shop: Shop) {
    setError("");
    setMsg("");
    setBusyId(shop.id);
    try {
      const supabase = createClient();
      const m = months[shop.id] ?? 1;
      const base = shop.subscription_end_date ?? todayISO();
      // التمديد من تاريخ الانتهاء الحالي إن كان في المستقبل، وإلا من اليوم.
      const start = new Date(base > todayISO() ? base : todayISO());
      start.setMonth(start.getMonth() + m);
      const newEnd = start.toISOString().slice(0, 10);

      const { error: shopError } = await supabase
        .from("shops")
        .update({ subscription_end_date: newEnd, subscription_status: "active" })
        .eq("id", shop.id);
      if (shopError) {
        setError(shopError.message);
        return;
      }
      // سجل اشتراك جديد في جدول subscriptions ليبقى الجدول متسقًا.
      await supabase.from("subscriptions").insert({
        shop_id: shop.id,
        plan: "extended",
        start_date: todayISO(),
        end_date: newEnd,
        status: "active",
        amount: null,
      });
      setMsg(t("saved"));
      router.refresh();
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusyId(null);
    }
  }

  async function toggleSubscription(shop: Shop) {
    setError("");
    setMsg("");
    setBusyId(shop.id);
    try {
      const supabase = createClient();
      const suspending = shop.subscription_status !== "suspended";
      // الإيقاف يقفل البرنامج فعليًا (middleware يقفل عند is_active=false)،
      // والتفعيل يعيد فتحه.
      const { error } = await supabase
        .from("shops")
        .update({
          subscription_status: suspending ? "suspended" : "active",
          is_active: !suspending,
        })
        .eq("id", shop.id);
      if (error) {
        setError(error.message);
        return;
      }
      setMsg(t("saved"));
      router.refresh();
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("subscriptions")}</h1>

      <Card>
        <p className="text-xs leading-relaxed text-slate-400">
          {t("subscription_locked_note")}
        </p>
      </Card>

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

      {shops.length === 0 ? (
        <EmptyState text={t("no_shops")} />
      ) : (
        <div className="space-y-3">
          {shops.map((s) => {
            const left = daysLeft(s.subscription_end_date);
            const isExpired =
              s.subscription_status === "expired" || (left !== null && left < 0);
            const sub = latestSub(s.id);
            const m = months[s.id] ?? 1;
            return (
              <Card key={s.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-slate-100">{s.name}</div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {t("plan")}: {sub?.plan ?? t("not_set")} ·{" "}
                      {t("subscription_end")}{" "}
                      {s.subscription_end_date
                        ? formatDate(s.subscription_end_date)
                        : t("not_set")}
                      {left !== null && ` · ${t("days_left")} ${left}`}
                    </div>
                  </div>
                  <Badge
                    color={
                      isExpired
                        ? "#ef4444"
                        : s.subscription_status === "suspended"
                          ? "#ef4444"
                          : "#22c55e"
                    }
                  >
                    {isExpired
                      ? t("expired")
                      : s.subscription_status === "suspended"
                        ? t("suspended")
                        : t("active")}
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="text-sm font-semibold text-slate-300">
                    {t("extend_by")}
                  </label>
                  <select
                    value={m}
                    onChange={(e) =>
                      setMonths({ ...months, [s.id]: Number(e.target.value) })
                    }
                    style={{ width: "auto" }}
                  >
                    {MONTH_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {t(
                          n === 1
                            ? "month_1"
                            : n === 3
                              ? "month_3"
                              : n === 6
                                ? "month_6"
                                : "month_12",
                        )}
                      </option>
                    ))}
                  </select>
                  <Btn
                    onClick={() => extend(s)}
                    disabled={busyId === s.id}
                  >
                    {t("extend_subscription")}
                  </Btn>
                  <Btn
                    variant={
                      s.subscription_status === "suspended" ? "gold" : "danger"
                    }
                    onClick={() => toggleSubscription(s)}
                    disabled={busyId === s.id}
                  >
                    {s.subscription_status === "suspended"
                      ? t("resume_subscription")
                      : t("suspend_subscription")}
                  </Btn>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
