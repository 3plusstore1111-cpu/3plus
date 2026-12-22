import { NextResponse } from "next/server";
import { createClient as createAdminClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireOwner } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/api-error";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/create-user — المالك فقط.
 * ينشئ مستخدمًا (صاحب محل أو موظف) عبر auth.admin + صف في profiles.
 * DELETE /api/admin/create-user — المالك فقط.
 * يحذف مستخدمًا من Auth (صف profiles يُحذف تلقائيًا عبر on delete cascade).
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
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const role = String(body.role ?? "");
    const shop_id = body.shop_id ? String(body.shop_id) : null;
    const full_name = String(body.full_name ?? "").trim();
    const permissions =
      body.permissions && typeof body.permissions === "object"
        ? (body.permissions as Record<string, boolean>)
        : {};
    const commissionType = [
      "none",
      "percent_profit",
      "percent_service",
      "fixed",
    ].includes(String(body.commission_type ?? "none"))
      ? String(body.commission_type ?? "none")
      : "none";
    const commissionValue =
      commissionType === "none" ? 0 : Number(body.commission_value) || 0;

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "إيميل صحيح مطلوب." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "كلمة السر 6 أحرف على الأقل." },
        { status: 400 },
      );
    }
    if (role !== "shop_owner" && role !== "employee") {
      return NextResponse.json(
        { error: "الدور يجب أن يكون صاحب محل أو موظف." },
        { status: 400 },
      );
    }
    if (!shop_id) {
      return NextResponse.json({ error: "اختر المحل أولًا." }, { status: 400 });
    }

    const client = admin();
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

    let { error: profileError } = await client.from("profiles").insert({
      id: data.user.id,
      email,
      role,
      shop_id,
      full_name: full_name || null,
      permissions,
      commission_type: commissionType,
      commission_value: commissionValue,
    });
    if (profileError && /commission/.test(profileError.message)) {
      // تحديث 0010 لم يُشغَّل بعد: ننشئ الحساب بدون العمولة
      ({ error: profileError } = await client.from("profiles").insert({
        id: data.user.id,
        email,
        role,
        shop_id,
        full_name: full_name || null,
        permissions,
      }));
    }
    if (profileError) {
      await client.auth.admin.deleteUser(data.user.id);
      return NextResponse.json({ error: profileError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, id: data.user.id });
  } catch (error) {
    const message = errorMessage(error);
    const status =
      message.includes("غير مصرّح") || message.includes("غير مسجّل") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  try {
    const owner = await requireOwner();
    const body = await request.json().catch(() => ({}));
    const user_id = String(body.user_id ?? "");
    if (!user_id) {
      return NextResponse.json({ error: "معرّف المستخدم مطلوب." }, { status: 400 });
    }
    if (user_id === owner.id) {
      return NextResponse.json(
        { error: "لا يمكنك حذف حسابك أنت." },
        { status: 400 },
      );
    }

    const client = admin();
    const { error } = await client.auth.admin.deleteUser(user_id);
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
