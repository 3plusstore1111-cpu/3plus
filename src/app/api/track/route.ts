import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { errorMessage } from "@/lib/api-error";

export const dynamic = "force-dynamic";

/**
 * GET /api/track?code=3P-XXXXX — تتبع عام بدون دخول.
 * يستخدم service-role للبحث عبر كل المحلات بالكود، ويُرجع حقولًا عامة
 * فقط (الجهاز، الحالة، اسم المحل، تاريخ الاستلام) — بلا أسعار أو هواتف.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get("code") ?? "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "code مطلوب" }, { status: 400 });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) {
      return NextResponse.json(
        { error: "إعدادات الخادم غير مكتملة" },
        { status: 500 },
      );
    }
    const supabase = createClient(url, key);
    const { data: repair, error } = await supabase
      .from("repairs")
      .select("code, device_type, device_model, status, created_at, shop_id")
      .eq("code", code)
      .maybeSingle();
    if (error || !repair) {
      return NextResponse.json(
        { error: "لم يتم العثور على صيانة بهذا الكود" },
        { status: 404 },
      );
    }
    const { data: shop } = await supabase
      .from("shops")
      .select("name")
      .eq("id", repair.shop_id)
      .maybeSingle();
    return NextResponse.json({
      code: repair.code,
      device_type: repair.device_type,
      device_model: repair.device_model,
      status: repair.status,
      shop_name: shop?.name ?? "",
      created_at: repair.created_at,
    });
  } catch (error) {
    const message = errorMessage(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
