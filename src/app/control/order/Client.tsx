"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import type { Shop } from "@/lib/types";
import {
  DEFAULT_SECTION_ORDER,
  orderSections,
} from "@/lib/sections";
import { Btn, Card, EmptyState, Field } from "@/components/ui";

export default function OrderClient({
  shops,
  savedOrders,
}: {
  shops: Shop[];
  savedOrders: Record<string, string[]>;
}) {
  const { t } = useLang();
  const [shopId, setShopId] = useState(shops[0]?.id ?? "");
  const [order, setOrder] = useState<string[]>(
    savedOrders[shops[0]?.id ?? ""] ?? [...DEFAULT_SECTION_ORDER],
  );
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function pickShop(id: string) {
    setShopId(id);
    setOrder(savedOrders[id] ?? [...DEFAULT_SECTION_ORDER]);
    setMsg("");
    setError("");
  }

  function move(index: number, dir: -1 | 1) {
    const next = [...order];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
  }

  async function save() {
    if (!shopId) return;
    setError("");
    setMsg("");
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("app_settings").upsert({
        key: `section_order_${shopId}`,
        value: { order },
      });
      if (error) {
        setError(error.message);
        return;
      }
      setMsg(t("order_saved"));
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusy(false);
    }
  }

  const sections = orderSections(order.length ? order : null);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("section_order")}</h1>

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
        <>
          <Card>
            <Field label={t("select_shop")}>
              <select value={shopId} onChange={(e) => pickShop(e.target.value)}>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          </Card>

          {shopId ? (
            <Card>
              <ul className="space-y-2">
                {sections.map((s, i) => (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-navy2 px-3 py-2.5"
                  >
                    <span className="text-sm font-bold text-slate-100">
                      {i + 1}. {t(s.key)}
                    </span>
                    <span className="flex shrink-0 gap-1.5">
                      <button
                        onClick={() => move(i, -1)}
                        disabled={i === 0}
                        className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40"
                      >
                        ↑ {t("move_up")}
                      </button>
                      <button
                        onClick={() => move(i, 1)}
                        disabled={i === sections.length - 1}
                        className="rounded-lg border border-line px-3 py-1.5 text-xs font-bold text-slate-200 disabled:opacity-40"
                      >
                        ↓ {t("move_down")}
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              <Btn onClick={save} disabled={busy} className="mt-4 w-full">
                {busy ? t("loading") : t("save_order")}
              </Btn>
            </Card>
          ) : (
            <EmptyState text={t("choose_shop_first")} />
          )}
        </>
      )}
    </div>
  );
}
