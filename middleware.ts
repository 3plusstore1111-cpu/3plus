import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * حماية المسارات + تحديث جلسة Supabase + قفل الاشتراك المنتهي.
 * إن غابت متغيرات البيئة (وضع تطوير بدون Supabase) يُسمح بالمرور
 * وتتولى الصفحات نفسها إظهار رسالة الإعداد.
 */
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const path = request.nextUrl.pathname;

  const res = NextResponse.next({ request });

  if (!url || !anon) return res;

  // مسارات API العامة: التتبع العام، النسخ الاحتياطي المجدول، والإعداد الأول
  if (
    path.startsWith("/api/track") ||
    path.startsWith("/api/cron") ||
    path.startsWith("/api/setup")
  ) {
    return res;
  }

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          res.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isAuthPage =
    path === "/login" ||
    path.startsWith("/forgot-password") ||
    path.startsWith("/reset-password") ||
    path === "/setup" ||
    path.startsWith("/track");

  if (!user && !isAuthPage && path !== "/") {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (user && path === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  if (!user) return res;

  // جلب الملف الشخصي مرة واحدة للتحقق من الدور والاشتراك
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, shop_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return res;

  // لوحة المالك للمالك فقط
  if (path.startsWith("/control") && profile.role !== "owner") {
    return NextResponse.redirect(new URL("/shop", request.url));
  }

  // قفل الاشتراك المنتهي في برنامج المحل (ما عدا صفحة القفل والدعم والتتبع)
  if (
    path.startsWith("/shop") &&
    !path.startsWith("/shop/locked") &&
    !path.startsWith("/shop/support") &&
    profile.shop_id
  ) {
    const { data: shop } = await supabase
      .from("shops")
      .select("subscription_end_date, subscription_status, is_active")
      .eq("id", profile.shop_id)
      .maybeSingle();
    if (shop) {
      const expired =
        shop.is_active === false ||
        shop.subscription_status === "expired" ||
        (shop.subscription_end_date &&
          new Date(shop.subscription_end_date) <
            new Date(new Date().toISOString().slice(0, 10)));
      if (expired) {
        return NextResponse.redirect(new URL("/shop/locked", request.url));
      }
    }
  }

  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
