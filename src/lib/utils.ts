import type { Repair, RepairStatus } from "./types";

export function cn(
  ...xs: (string | false | null | undefined)[]
): string {
  return xs.filter(Boolean).join(" ");
}

/** تنسيق المبالغ بالجنيه المصري */
export function fmtMoney(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  return `${v.toLocaleString("ar-EG", { maximumFractionDigits: 2 })} ج.م`;
}

/** صافي الربح = (سعر الخدمة − الخصم) − تكلفة القطع − تكلفة الشغل */
export function profitOf(r: {
  service_price: number;
  discount?: number;
  parts_cost: number;
  labour_cost: number;
}): number {
  return (
    Number(r.service_price || 0) -
    Number(r.discount || 0) -
    Number(r.parts_cost || 0) -
    Number(r.labour_cost || 0)
  );
}

/** المتبقي على العميل = (سعر الخدمة − الخصم) − العربون */
export function remainingOf(r: {
  service_price: number;
  discount?: number;
  deposit: number;
}): number {
  return Math.max(
    0,
    Number(r.service_price || 0) -
      Number(r.discount || 0) -
      Number(r.deposit || 0),
  );
}

/** توحيد رقم الهاتف للصيغة الدولية (مصر: 01xxxxxxxxx ← +20...) */
export function normalizePhone(raw: string): string {
  let p = (raw || "").replace(/[\s\-()]/g, "");
  if (!p) return p;
  if (p.startsWith("+")) return p;
  if (p.startsWith("00")) return "+" + p.slice(2);
  if (p.startsWith("0")) return "+20" + p.slice(1);
  if (p.length === 10 && p.startsWith("1")) return "+20" + p;
  return p;
}

/** رابط واتساب جاهز برسالة */
export function waLink(phone: string, message: string): string {
  const p = normalizePhone(phone).replace("+", "");
  return `https://wa.me/${p}?text=${encodeURIComponent(message)}`;
}

/**
 * رابط تتبع الصيانة العام — هذا ما يجب أن يحمله الـ QR، لا الكود
 * وحده: الكود وحده نص عادي تفتحه كاميرا الهاتف كبحث في مواقع
 * أخرى، أما الرابط فيفتح صفحة التتبع مباشرة. يُبنى من نطاق
 * الموقع الحالي فيعمل على أي دومين يُربط لاحقًا دون تعديل.
 */
export function trackUrl(code: string): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/track?code=${encodeURIComponent(code)}`;
}

/**
 * رسالة الواتساب الجاهزة للعميل: ترحيب + كود التتبع في سطر لوحده
 * عشان يتنسخ بسهولة + لينك يفتح حالة الصيانة على طول (الكود
 * جواه) مع شرح فوقه.
 */
export function customerWhatsappMessage(
  shopName: string,
  code: string,
  lang: "ar" | "en",
): string {
  const link = trackUrl(code);
  if (lang === "en") {
    return [
      `👋 Welcome to ${shopName} 📱`,
      ``,
      `Great to see you ❤️`,
      ``,
      `${shopName} team for mobile services, accessories and repairs.`,
      ``,
      `Your repair tracking code:`,
      code,
      ``,
      `Tap this link to see how far your phone repair has reached:`,
      link,
    ].join("\n");
  }
  return [
    `👋 أهلاً بيك في ${shopName} 📱`,
    ``,
    `نورتنا ❤️`,
    ``,
    `معاك فريق ${shopName} لخدمات الموبايلات والإكسسوارات والصيانة.`,
    ``,
    `كود تتبع صيانتك:`,
    code,
    ``,
    `دوس على اللينك ده هتعرف تليفونك وصل لفين في الصيانة:`,
    link,
  ].join("\n");
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** الأيام المتبقية على تاريخ ما (سالب إن انتهى) */
export function daysLeft(endDate: string | null | undefined): number | null {
  if (!endDate) return null;
  const end = new Date(endDate).getTime();
  const now = new Date(todayISO()).getTime();
  return Math.round((end - now) / 86400000);
}

/** كود تتبع قصير للصيانة مثل 3P-7K2Q9 */
export function genRepairCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++)
    s += chars[Math.floor(Math.random() * chars.length)];
  return `3P-${s}`;
}

export const STATUS_LABELS: Record<
  RepairStatus,
  { ar: string; en: string; color: string }
> = {
  new: { ar: "جديدة", en: "New", color: "#38bdf8" },
  in_progress: { ar: "قيد الصيانة", en: "In progress", color: "#f3c545" },
  ready: { ar: "جاهز للاستلام", en: "Ready for pickup", color: "#22c55e" },
  delivered: { ar: "تم التسليم", en: "Delivered", color: "#94a3b8" },
  cancelled: { ar: "ملغاة", en: "Cancelled", color: "#ef4444" },
  returned: { ar: "تم الإرجاع", en: "Returned", color: "#f59e0b" },
};

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("ar-EG", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("ar-EG", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}
