"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import type { Shop } from "@/lib/types";
import { FEATURE_KEYS, FEATURE_LABELS, type FeatureKey } from "@/lib/types";
import { Btn, Card, EmptyState, Field } from "@/components/ui";

export default function FeaturesClient({ shops }: { shops: Shop[] }) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [shopId, setShopId] = useState(shops[0]?.id ?? "");
  // الموردون مفعّلون افتراضيًا: الغائب يُحسب مفعّلًا حتى يوقفه المالك صراحةً.
  const [features, setFeatures] = useState<Record<string, boolean>>({
    suppliers: true,
    ...(shops[0]?.features ?? {}),
  });
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  function pickShop(id: string) {
    setShopId(id);
    setFeatures({
      suppliers: true,
      ...(shops.find((s) => s.id === id)?.features ?? {}),
    });
    setMsg("");
    setError("");
  }

  async function save() {
    if (!shopId) return;
    setError("");
    setMsg("");
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("shops")
        .update({ features })
        .eq("id", shopId);
      if (error) {
        setError(error.message);
        return;
      }
      setMsg(t("features_saved"));
      router.refresh();
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("features")}</h1>
      <p className="text-sm text-slate-400">{t("features_note")}</p>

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

          {shopId && (
            <Card>
              <div className="space-y-3">
                {FEATURE_KEYS.map((key: FeatureKey) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-navy2 px-3 py-2.5"
                  >
                    <span className="text-sm font-bold text-slate-100">
                      {FEATURE_LABELS[key][lang]}
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(features[key])}
                      onChange={(e) =>
                        setFeatures({ ...features, [key]: e.target.checked })
                      }
                      className="h-5 w-5"
                      style={{ width: "1.25rem" }}
                    />
                  </label>
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                {t("receipts_shared_note")}
              </p>
              <Btn onClick={save} disabled={busy} className="mt-4 w-full">
                {busy ? t("loading") : t("save")}
              </Btn>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
