import { NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/shop/staff — فريق المحل الحالي (لاختيار الفني وحساب العمولة).
 * profiles مقيدة بـ RLS (كل مستخدم يقرأ صفه فقط)، لذا نقرأ بمفتاح
 * الخدمة بعد التأكد من هوية الطالب ومحله.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const { data: me } = await supabase
      .from("profiles")
      .select("shop_id, role")
      .eq("id", user.id)
      .single();
    if (!me?.shop_id) {
      return NextResponse.json({ staff: [] });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) {
      return NextResponse.json({ staff: [] });
    }
    const admin = createAdminClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await admin
      .from("profiles")
      .select("id, full_name, email, role, commission_type, commission_value")
      .eq("shop_id", me.shop_id)
      .order("created_at", { ascending: true });
    if (error) {
      // أعمدة العمولة قد لا تكون موجودة قبل تحديث قاعدة البيانات
      const { data: basic } = await admin
        .from("profiles")
        .select("id, full_name, email, role")
        .eq("shop_id", me.shop_id)
        .order("created_at", { ascending: true });
      return NextResponse.json({
        staff: (basic ?? []).map((p) => ({
          ...p,
          commission_type: "none",
          commission_value: 0,
        })),
      });
    }
    return NextResponse.json({ staff: data ?? [] });
  } catch {
    return NextResponse.json({ staff: [] });
  }
}
