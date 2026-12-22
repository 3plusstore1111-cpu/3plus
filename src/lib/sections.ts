// أقسام برنامج المحل — تُستخدم في ترتيب الأقسام (Control) ومعاينة العميل
// وصلاحيات أقسام الموظفين. المعرّف ثابت ويُحفظ في app_settings.

import type { DictKey } from "./i18n";

export interface ShopSection {
  id: string;
  key: DictKey;
}

export const SHOP_SECTIONS: ShopSection[] = [
  { id: "home", key: "nav_home" },
  { id: "maintenance", key: "add_maintenance" },
  { id: "accounts", key: "drawer_accounts" },
  { id: "closing", key: "daily_closing" },
  { id: "profits", key: "monthly_profits" },
  { id: "log", key: "maintenance_log" },
  { id: "customers", key: "customer_log" },
  { id: "inventory", key: "inventory" },
  { id: "suppliers", key: "suppliers" },
  { id: "staff", key: "staff_accounting" },
  { id: "due", key: "due_alerts" },
  { id: "returns", key: "returns_losses" },
  { id: "qr", key: "qr_tracking" },
  { id: "support", key: "support_title" },
  { id: "settings", key: "shop_settings" },
];

export const DEFAULT_SECTION_ORDER: string[] = SHOP_SECTIONS.map((s) => s.id);

/** يرتّب الأقسام حسب ترتيب محفوظ، مع إلحاق أي أقسام جديدة في النهاية */
export function orderSections(saved: string[] | null): ShopSection[] {
  if (!saved || saved.length === 0) return SHOP_SECTIONS;
  const byId = new Map(SHOP_SECTIONS.map((s) => [s.id, s]));
  const ordered = saved
    .map((id) => byId.get(id))
    .filter((s): s is ShopSection => Boolean(s));
  for (const s of SHOP_SECTIONS) {
    if (!saved.includes(s.id)) ordered.push(s);
  }
  return ordered;
}

/** يستخرج مصفوفة ترتيب من قيمة app_settings (مصفوفة مباشرة أو { order: [...] }) */
export function parseSectionOrder(value: unknown): string[] | null {
  if (Array.isArray(value)) return value.filter((v) => typeof v === "string");
  if (value && typeof value === "object" && Array.isArray((value as { order?: unknown }).order)) {
    return ((value as { order: unknown[] }).order).filter(
      (v) => typeof v === "string",
    ) as string[];
  }
  return null;
}
