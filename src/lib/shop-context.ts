import { getMyShop, getProfile } from "@/lib/data";
import type { FeatureKey, Profile, Shop } from "@/lib/types";

/** سياق برنامج المحل: الملف الشخصي + المحل (أو null إن لم يوجد محل) */
export async function getShopContext(): Promise<{
  profile: Profile | null;
  shop: Shop | null;
}> {
  const profile = await getProfile();
  if (!profile?.shop_id) return { profile, shop: null };
  const shop = await getMyShop();
  return { profile, shop };
}

/** الموظف محدود الصلاحيات: إخفاء لوحة التحكم والأرباح */
export function hideProfits(profile: Profile | null): boolean {
  return profile?.permissions?.hide_profits === true;
}

/**
 * تكلفة القطع: تظهر للمالك وصاحب المحل دائمًا، وللموظف فقط إن
 * فعّلها المالك من كنترول ← المستخدمون والصلاحيات
 * (show_parts_cost). الافتراضي: مخفية عن الموظف تمامًا.
 */
export function canSeePartsCost(profile: Profile | null): boolean {
  if (!profile) return false;
  if (profile.role !== "employee") return true;
  return profile.permissions?.show_parts_cost === true;
}

/** هل الميزة مفعّلة لهذا المحل؟ */
export function featureOn(shop: Shop | null, key: FeatureKey): boolean {
  return shop?.features?.[key] === true;
}

/** صاحب المحل أو المالك (وليس موظفًا) */
export function isShopOwner(profile: Profile | null): boolean {
  return profile?.role === "shop_owner" || profile?.role === "owner";
}
