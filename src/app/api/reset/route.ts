import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getUserProfile } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/api-error";

export const dynamic = "force-dynamic";

/**
 * POST /api/reset — إعادة ضبط كاملة لبيانات محل.
 * المسموح: مالك النظام (يحدد shopId في الجسم) أو صاحب المحل نفسه.
 * يمسح: repairs (وتتبعها repair_parts بالـ cascade)، transactions،
 * closings، inventory_items، tickets، activity_log، losses، subscriptions.
 * يُبقي: shops و profiles و cash_accounts (مع تصفير أرصدتها الافتتاحية).
 */
export async function POST(request: Request) {
  try {
    const profile = await getUserProfile();
    if (!profile) {
      return NextResponse.json({ error: "غير مسجّل الدخول." }, { status: 401 });
    }
    const body = (await request.json().catch(() => ({}))) as {
      shopId?: string;
    };
    let shopId: string | null = null;
    if (profile.role === "owner") {
      shopId = body.shopId ?? profile.shop_id ?? null;
    } else if (profile.role === "shop_owner") {
      if (!body.shopId || body.shopId !== profile.shop_id) {
        return NextResponse.json(
          { error: "غير مصرّح: هذا المحل ليس محلك." },
          { status: 403 },
        );
      }
      shopId = profile.shop_id;
    } else {
      return NextResponse.json(
        { error: "غير مصرّح: متاحة لصاحب المحل فقط." },
        { status: 403 },
      );
    }
    if (!shopId) {
      return NextResponse.json({ error: "shopId مطلوب." }, { status: 400 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) {
      return NextResponse.json(
        { error: "إعدادات الخادم غير مكتملة (SUPABASE_SERVICE_ROLE_KEY)." },
        { status: 500 },
      );
    }
    const supabase = createClient(url, key);

    const tables = [
      "transactions",
      "losses",
      "tickets",
      "activity_log",
      "closings",
      "inventory_items",
      "suppliers",
      "subscriptions",
      "repairs",
    ];
    for (const table of tables) {
      const { error } = await supabase
        .from(table)
        .delete()
        .eq("shop_id", shopId);
      if (error) {
        return NextResponse.json(
          { error: `فشل مسح ${table}: ${error.message}` },
          { status: 500 },
        );
      }
    }
    // repair_parts تُمسح تلقائيًا مع repairs (on delete cascade)
    const { error: accErr } = await supabase
      .from("cash_accounts")
      .update({ opening_balance: 0 })
      .eq("shop_id", shopId);
    if (accErr) {
      return NextResponse.json({ error: accErr.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = errorMessage(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
