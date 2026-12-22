import { createClient } from "@/lib/supabase/client";

/**
 * إشعار داخل البرنامج + إشعار تليفون (Web Push) لأصحاب المحل.
 * لا يُفشل العملية الأصلية أبدًا: أي خطأ (مثلًا جدول الإشعارات
 * غير موجود بعد لأن تحديث قاعدة البيانات لم يُشغَّل) يُبتلع بصمت.
 */
export async function notifyShop(input: {
  shopId: string;
  type: string;
  title: string;
  body?: string;
  repairId?: string | null;
}): Promise<void> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error } = await supabase.from("notifications").insert({
      shop_id: input.shopId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      repair_id: input.repairId ?? null,
      actor_id: user?.id ?? null,
    });
    if (error) return;
    // إشعار التليفون — لا ننتظر نتيجته
    void fetch("/api/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        shopId: input.shopId,
        title: input.title,
        body: input.body ?? "",
        url: input.repairId
          ? `/shop/maintenance/${input.repairId}`
          : "/shop/notifications",
      }),
    }).catch(() => undefined);
  } catch {
    // الإشعارات لا توقف الشغل أبدًا
  }
}
