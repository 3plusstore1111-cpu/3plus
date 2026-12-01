import { NextResponse } from "next/server";
import { createClient as createAdminClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireOwner } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/api-error";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/reset-password — المالك فقط.
 * يغيّر كلمة سر أي مستخدم (صاحب محل أو موظف أو المالك نفسه)
 * عبر auth.admin، من دون الحاجة إلى إيميل استرجاع أو SQL يدوي.
 * الجسم: { user_id, password } — كلمة السر 6 أحرف على الأقل.
 */

function admin(): SupabaseClient {
  // trim: القيم الملصوقة من لوحة Supabase قد تحوي مسافة/سطرًا زائدًا.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new Error(
      "متغيرات بيئة Supabase مفقودة: اضبط NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  return createAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function POST(request: Request) {
  try {
    const owner = await requireOwner();
    void owner;

    const body = await request.json().catch(() => ({}));
    const user_id = String(body.user_id ?? "");
    const password = String(body.password ?? "");

    if (!user_id) {
      return NextResponse.json({ error: "معرّف المستخدم مطلوب." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "كلمة السر 6 أحرف على الأقل." },
        { status: 400 },
      );
    }

    const client = admin();
    const { error } = await client.auth.admin.updateUserById(user_id, {
      password,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = errorMessage(error);
    const status =
      message.includes("غير مصرّح") || message.includes("غير مسجّل") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
