"use client";

import type { Repair, RepairPart, Shop } from "@/lib/types";
import { fmtMoney, profitOf, remainingOf } from "@/lib/utils";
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
  parts,
  kind,
  onClose,
}: {
  shop: Shop;
  repair: Repair;
  parts: RepairPart[];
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
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={shop.logo_url}
                alt={brandName}
                className="mx-auto mb-2 h-16 w-16 rounded-full object-cover"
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
            <div className="flex justify-between">
              <span>{t("deposit")}:</span>
              <b>{fmtMoney(repair.deposit)}</b>
            </div>
            <div className="flex justify-between">
              <span>{t("remaining")}:</span>
              <b>{fmtMoney(remainingOf(repair))}</b>
            </div>
            {kind === "delivery" && (
              <div className="flex justify-between">
                <span>{t("profit")}:</span>
                <b>{fmtMoney(profitOf(repair))}</b>
              </div>
            )}
            {parts.length > 0 && (
              <div className="mt-2">
                <div className="font-bold">{t("inventory")}:</div>
                {parts.map((p) => (
                  <div key={p.id} className="flex justify-between">
                    <span>
                      {p.name} × {p.qty}
                    </span>
                    <span>{fmtMoney(p.sale_price * p.qty)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-col items-center gap-1">
            <QRCode value={repair.code} size={110} />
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
