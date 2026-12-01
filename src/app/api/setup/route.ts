import { NextResponse } from "next/server";
import { createClient as createAdminClient, type SupabaseClient } from "@supabase/supabase-js";
import { errorMessage } from "@/lib/api-error";

export const dynamic = "force-dynamic";

/**
 * GET /api/setup → { ownerExists: boolean }
 * POST /api/setup → إنشاء حساب مالك النظام (مرة واحدة فقط).
 * يستخدم عميل service-role لأنه يعمل قبل وجود أي جلسة،
 * ولأن قراءة profiles محكومة بـ RLS.
 */

function admin(): SupabaseClient {
  // trim: القيم الملصوقة من لوحة Supabase قد تحوي مسافة/سطرًا زائدًا
  // فيكسر مفتاحًا صحيحًا ظاهريًا.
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

async function ownerExists(client: SupabaseClient): Promise<boolean> {
  const { data, error } = await client
    .from("profiles")
    .select("id")
    .eq("role", "owner")
    .limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

export async function GET() {
  try {
    const client = admin();
    return NextResponse.json({ ownerExists: await ownerExists(client) });
  } catch (error) {
    const message = errorMessage(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const full_name = String(body.full_name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!full_name || !email || !email.includes("@")) {
      return NextResponse.json(
        { error: "الاسم والإيميل الصحيح مطلوبان." },
        { status: 400 },
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "كلمة السر 6 أحرف على الأقل." },
        { status: 400 },
      );
    }

    const client = admin();
    if (await ownerExists(client)) {
      return NextResponse.json(
        { error: "يوجد مالك بالفعل — سجّل دخولك." },
        { status: 409 },
      );
    }

    const { data, error } = await client.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name },
    });
    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? "تعذّر إنشاء الحساب." },
        { status: 400 },
      );
    }

    const { error: profileError } = await client.from("profiles").insert({
      id: data.user.id,
      email,
      role: "owner",
      shop_id: null,
      full_name,
      permissions: {},
    });
    if (profileError) {
      // لا نترك مستخدم auth بلا صف profile — نتراجع عن الإنشاء.
      await client.auth.admin.deleteUser(data.user.id);
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, id: data.user.id });
  } catch (error) {
    const message = errorMessage(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
