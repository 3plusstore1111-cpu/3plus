"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import type { Shop } from "@/lib/types";
import { Badge, Btn, Card, EmptyState } from "@/components/ui";

export default function ColorsClient({ shops }: { shops: Shop[] }) {
  const { t } = useLang();
  const router = useRouter();
  const [colors, setColors] = useState<Record<string, string>>(
    Object.fromEntries(
      shops.map((s) => [s.id, s.colors?.primary ?? "#f3c545"]),
    ),
  );
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  async function saveColor(shop: Shop) {
    setError("");
    setMsg("");
    setBusyId(shop.id);
    try {
      const supabase = createClient();
      const primary = colors[shop.id] ?? "#f3c545";
      const { error } = await supabase
        .from("shops")
        .update({ colors: { ...(shop.colors ?? {}), primary } })
        .eq("id", shop.id);
      if (error) {
        setError(error.message);
        return;
      }
      setMsg(t("color_saved"));
      router.refresh();
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("colors_templates")}</h1>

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
        <h2 className="mb-1 font-black text-slate-100">{t("template")}</h2>
        <div className="flex items-center gap-2">
          <Badge color="#f3c545">{t("big_cards_template")}</Badge>
          <Badge color="#22c55e">{t("approved_template")}</Badge>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          {t("template_note")}
        </p>
      </Card>

      {shops.length === 0 ? (
        <EmptyState text={t("no_shops")} />
      ) : (
        <div className="space-y-3">
          {shops.map((s) => (
            <Card key={s.id}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="font-black text-slate-100">{s.name}</div>
                <span
                  className="inline-block h-6 w-6 rounded-full border border-line"
                  style={{ background: colors[s.id] ?? "#f3c545" }}
                />
              </div>
              <label className="mb-1 block text-sm font-semibold text-slate-300">
                {t("primary_color")}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={colors[s.id] ?? "#f3c545"}
                  onChange={(e) =>
                    setColors({ ...colors, [s.id]: e.target.value })
                  }
                  className="h-11 w-16 shrink-0 cursor-pointer p-1"
                />
                <input
                  value={colors[s.id] ?? "#f3c545"}
                  onChange={(e) =>
                    setColors({ ...colors, [s.id]: e.target.value })
                  }
                  dir="ltr"
                  maxLength={7}
                  className="flex-1"
                />
                <Btn onClick={() => saveColor(s)} disabled={busyId === s.id}>
                  {busyId === s.id ? t("loading") : t("save")}
                </Btn>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
