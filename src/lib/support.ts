import { createClient as createServiceClient } from "@supabase/supabase-js";

export interface SupportNumbers {
  phone: string | null;
  whatsapp: string | null;
}

/**
 * أرقام الدعم: من المحل أولًا، وإن غابت فمن app_settings العامة.
 * قراءة app_settings محصورة بالمالك في RLS، لذلك تُقرأ هنا بعميل
 * service-role (قراءة مفتاحين عامين فقط) مع تجاهل أي خطأ بصمت.
 */
export async function getSupportNumbers(
  shopPhone?: string | null,
  shopWhatsapp?: string | null,
): Promise<SupportNumbers> {
  let phone = shopPhone ?? null;
  let whatsapp = shopWhatsapp ?? null;
  if (phone && whatsapp) return { phone, whatsapp };
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) return { phone, whatsapp };
    const supabase = createServiceClient(url, key);
    const { data } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["support_phone", "support_whatsapp"]);
    for (const row of data ?? []) {
      const v =
        typeof row.value === "string" ? row.value : JSON.stringify(row.value);
      if (row.key === "support_phone" && !phone) phone = v || null;
      if (row.key === "support_whatsapp" && !whatsapp) whatsapp = v || null;
    }
  } catch {
    /* تجاهل — تُعرض أرقام المحل فقط */
  }
  return { phone, whatsapp };
}
