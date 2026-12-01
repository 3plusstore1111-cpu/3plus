"use client";

import { useLang } from "@/lib/i18n";
import type { RepairStatus } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/utils";
import { Badge } from "@/components/ui";

/** شارة حالة الصيانة بألوانها */
export default function StatusBadge({ status }: { status: RepairStatus }) {
  const { lang } = useLang();
  const s = STATUS_LABELS[status] ?? STATUS_LABELS.new;
  return <Badge color={s.color}>{lang === "ar" ? s.ar : s.en}</Badge>;
}
