"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";
import { Badge, Btn, Card } from "@/components/ui";

const RECEIPT_SQL = `-- 3PLUS — SQL إعدادات الإيصالات (يُشغَّل من SQL Editor في Supabase)
-- تفعيل ميزة الإيصالات لكل المحلات النشطة:
update public.shops
set features = features || '{"receipts": true}'::jsonb
where is_active = true;

-- إيقاف الإيصالات لمحل محدد (استبدل <SHOP_ID> بمعرّف المحل):
-- update public.shops
-- set features = features || '{"receipts": false}'::jsonb
-- where id = '<SHOP_ID>';`;

const ACH_KEYS = [
  "ach_1",
  "ach_2",
  "ach_3",
  "ach_4",
  "ach_5",
  "ach_6",
  "ach_7",
  "ach_8",
] as const;

export default function PackageClient() {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);

  async function copySql() {
    try {
      await navigator.clipboard.writeText(RECEIPT_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // نسخ احتياطي للمتصفحات القديمة
      const ta = document.createElement("textarea");
      ta.value = RECEIPT_SQL;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("update_package")}</h1>

      <Card>
        <h2 className="mb-3 font-black text-slate-100">{t("version")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>1.0.0</Badge>
          <span className="text-sm text-slate-300">{t("standalone_version")}</span>
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-black text-slate-100">{t("receipt_sql")}</h2>
          <Btn variant="ghost" onClick={copySql}>
            {copied ? t("copied") : t("copy")}
          </Btn>
        </div>
        <pre
          dir="ltr"
          className="overflow-x-auto rounded-xl border border-line bg-navy p-3 text-left text-xs leading-relaxed text-slate-200"
        >
          {RECEIPT_SQL}
        </pre>
      </Card>

      <Card>
        <h2 className="mb-3 font-black text-slate-100">{t("changelog")}</h2>
        <ul className="space-y-1.5">
          {ACH_KEYS.map((k) => (
            <li key={k} className="flex items-center gap-2 text-sm text-slate-200">
              <span className="text-gold">✓</span>
              {t(k)}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
