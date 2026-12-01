"use client";

import { useLang } from "@/lib/i18n";
import { normalizePhone } from "@/lib/utils";
import { Card } from "@/components/ui";

export default function LockedClient({
  supportPhone,
  supportWhatsapp,
}: {
  supportPhone: string | null;
  supportWhatsapp: string | null;
}) {
  const { t } = useLang();
  const waNumber = supportWhatsapp
    ? normalizePhone(supportWhatsapp).replace("+", "")
    : null;
  return (
    <div className="space-y-4 pt-10 text-center">
      <div className="text-4xl font-black text-gold">3PLUS</div>
      <Card className="space-y-3">
        <div className="text-5xl">🔒</div>
        <h1 className="text-xl font-black text-red-400">{t("locked_title")}</h1>
        <p className="text-sm text-slate-300">{t("locked_msg")}</p>
        <div className="grid grid-cols-2 gap-2 pt-2">
          {supportPhone ? (
            <a
              href={`tel:${supportPhone}`}
              className="rounded-xl bg-gold py-2.5 text-sm font-bold text-[#0b1220]"
            >
              {t("call_us")}
            </a>
          ) : (
            <div className="rounded-xl border border-line py-2.5 text-sm text-slate-500">
              {t("support_unavailable")}
            </div>
          )}
          {waNumber ? (
            <a
              href={`https://wa.me/${waNumber}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white"
            >
              {t("whatsapp_us")}
            </a>
          ) : (
            <div className="rounded-xl border border-line py-2.5 text-sm text-slate-500">
              {t("support_unavailable")}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
