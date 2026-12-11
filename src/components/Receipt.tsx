"use client";

import type { Repair, Shop } from "@/lib/types";
import { fmtMoney, remainingOf, trackUrl } from "@/lib/utils";
import { useLang } from "@/lib/i18n";
import QRCode from "./QRCode";
import { Btn } from "./ui";

/**
 * إيصال استلام / تسليم — بهوية المحل (الاسم والشعار) أعلى الإيصال.
 * الطباعة تطبع الإيصال فقط (انظر globals.css).
 */
export default function Receipt({
  shop,
  repair,
  kind,
  onClose,
}: {
  shop: Shop;
  repair: Repair;
  kind: "receive" | "delivery";
  onClose: () => void;
}) {
  const { t, lang } = useLang();
  const title =
    kind === "receive" ? t("receipt_receive") : t("receipt_delivery");
  const brandName = shop.receipt_name || shop.name;
  const warrantyLabel =
    repair.warranty_months === 0
      ? t("warranty_none")
      : lang === "ar"
        ? `الضمان: ${repair.warranty_months} ${repair.warranty_months === 1 ? "شهر" : "شهور"}`
        : `Warranty: ${repair.warranty_months} month(s)`;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3">
      <div className="mx-auto max-w-md">
        <div className="receipt-print rounded-2xl bg-white p-5 text-black">
          <div className="text-center">
            {shop.logo_url ? (
              // الشعار يظهر كما هو بشكله الطبيعي وخلفيته الشفافة،
              // بلا قص دائري — أي شكل شعار لأي محل يتحط زي ما هو.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={shop.logo_url}
                alt={brandName}
                className="mx-auto mb-2 h-24 w-auto max-w-[200px] object-contain"
              />
            ) : (
              <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-[#0b1220] text-xl font-black text-[#f3c545]">
                3+
              </div>
            )}
            <div className="text-xl font-black">{brandName}</div>
            {shop.phone && (
              <div className="text-sm text-slate-600">{shop.phone}</div>
            )}
            {shop.address && (
              <div className="text-sm text-slate-600">{shop.address}</div>
            )}
            <div className="mt-2 border-t border-dashed border-slate-300 pt-2 text-lg font-black">
              {title}
            </div>
          </div>

          <div className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span>{t("repair_code")}:</span>
              <b dir="ltr">{repair.code}</b>
            </div>
            <div className="flex justify-between">
              <span>{t("customer_name")}:</span>
              <b>{repair.customer_name}</b>
            </div>
            <div className="flex justify-between">
              <span>{t("customer_phone")}:</span>
              <b dir="ltr">{repair.customer_phone}</b>
            </div>
            <div className="flex justify-between">
              <span>
                {t("device_type")} / {t("device_model")}:
              </span>
              <b>
                {repair.device_type} {repair.device_model}
              </b>
            </div>
            <div className="flex justify-between">
              <span>{t("fault_desc")}:</span>
              <b>{repair.fault_description}</b>
            </div>
            <div className="flex justify-between">
              <span>{t("status")}:</span>
              <b>{repair.status}</b>
            </div>
            <div className="flex justify-between">
              <span>{warrantyLabel}</span>
              <span />
            </div>
          </div>

          <div className="mt-3 border-t border-dashed border-slate-300 pt-2 text-sm">
            <div className="flex justify-between">
              <span>{t("service_price")}:</span>
              <b>{fmtMoney(repair.service_price)}</b>
            </div>
            {Number(repair.discount || 0) > 0 && (
              <div className="flex justify-between">
                <span>{t("discount")}:</span>
                <b>− {fmtMoney(repair.discount)}</b>
              </div>
            )}
            <div className="flex justify-between">
              <span>{t("deposit")}:</span>
              <b>{fmtMoney(repair.deposit)}</b>
            </div>
            <div className="flex justify-between">
              <span>{t("remaining")}:</span>
              <b>{fmtMoney(remainingOf(repair))}</b>
            </div>
          </div>

          <div className="mt-4 flex flex-col items-center gap-1">
            <QRCode value={trackUrl(repair.code)} size={110} />
            <div className="text-xs text-slate-500" dir="ltr">
              {repair.code}
            </div>
          </div>
        </div>

        <div className="mt-3 flex gap-2">
          <Btn variant="gold" className="flex-1" onClick={() => window.print()}>
            {t("print")} / {t("download")}
          </Btn>
          <Btn variant="ghost" className="flex-1" onClick={onClose}>
            {t("close")}
          </Btn>
        </div>
      </div>
    </div>
  );
}
