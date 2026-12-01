"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";
import type { Shop } from "@/lib/types";
import { FEATURE_KEYS, FEATURE_LABELS, type FeatureKey } from "@/lib/types";
import { daysLeft, formatDate } from "@/lib/utils";
import { orderSections } from "@/lib/sections";
import { Badge, Card, EmptyState, Field } from "@/components/ui";

export default function PreviewClient({
  shops,
  savedOrders,
}: {
  shops: Shop[];
  savedOrders: Record<string, string[]>;
}) {
  const { t, lang } = useLang();
  const [shopId, setShopId] = useState(shops[0]?.id ?? "");
  const shop = shops.find((s) => s.id === shopId);

  const sections = orderSections(shop ? savedOrders[shop.id] ?? null : null);
  const enabledFeatures = shop
    ? FEATURE_KEYS.filter((k: FeatureKey) => shop.features?.[k])
    : [];
  const left = shop ? daysLeft(shop.subscription_end_date) : null;
  const isExpired =
    shop &&
    (shop.subscription_status === "expired" || (left !== null && left < 0));

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("client_preview")}</h1>
      <p className="text-sm text-slate-400">{t("preview_note")}</p>

      {shops.length === 0 ? (
        <EmptyState text={t("no_shops")} />
      ) : (
        <>
          <Card>
            <Field label={t("select_shop")}>
              <select value={shopId} onChange={(e) => setShopId(e.target.value)}>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          </Card>

          {shop && (
            <>
              <Card>
                <h2 className="mb-1 font-black text-slate-100">{shop.name}</h2>
                <div className="flex flex-wrap gap-2">
                  <Badge color={shop.is_active ? "#22c55e" : "#ef4444"}>
                    {shop.is_active ? t("active") : t("suspended")}
                  </Badge>
                  <Badge color={isExpired ? "#ef4444" : "#22c55e"}>
                    {t("subscription_status")}:{" "}
                    {isExpired
                      ? t("expired")
                      : shop.subscription_end_date
                        ? `${formatDate(shop.subscription_end_date)} · ${t("days_left")} ${left}`
                        : t("not_set")}
                  </Badge>
                </div>
              </Card>

              <Card>
                <h2 className="mb-3 font-black text-slate-100">
                  {t("visible_sections")}
                </h2>
                <ul className="space-y-1.5">
                  {sections.map((s, i) => (
                    <li
                      key={s.id}
                      className="rounded-lg border border-line bg-navy2 px-3 py-2 text-sm font-bold text-slate-200"
                    >
                      {i + 1}. {t(s.key)}
                    </li>
                  ))}
                </ul>
              </Card>

              <Card>
                <h2 className="mb-3 font-black text-slate-100">
                  {t("enabled_features")}
                </h2>
                {enabledFeatures.length === 0 ? (
                  <EmptyState text={t("no_data")} />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {enabledFeatures.map((k: FeatureKey) => (
                      <Badge key={k}>{FEATURE_LABELS[k][lang]}</Badge>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="mb-3 font-black text-slate-100">
                  {t("color_and_template")}
                </h2>
                <div className="flex items-center gap-3 text-sm text-slate-200">
                  <span
                    className="inline-block h-8 w-8 rounded-full border border-line"
                    style={{ background: shop.colors?.primary ?? "#f3c545" }}
                  />
                  <span dir="ltr">{shop.colors?.primary ?? "#f3c545"}</span>
                  <span>·</span>
                  <span>{t("big_cards_template")}</span>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
