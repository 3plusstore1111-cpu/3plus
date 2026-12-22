import { redirect } from "next/navigation";
import { getCurrentUser, getUserProfile } from "@/lib/supabase/server";
import { getMyShop } from "@/lib/data";
import { BottomNav, ShopHeader } from "@/components/ui";
import { daysLeft } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }
  if (!user) redirect("/login");

  let profile = null;
  try {
    profile = await getUserProfile();
  } catch {
    profile = null;
  }
  if (!profile) redirect("/setup");

  let shop = null;
  try {
    shop = await getMyShop();
  } catch {
    shop = null;
  }

  const left = shop ? daysLeft(shop.subscription_end_date) : null;
  const showWarning =
    shop && left !== null && left >= 0 && left <= 30 && shop.is_active;

  return (
    <div className="min-h-screen bg-navy pb-24 text-slate-100">
      <ShopHeader
        shopName={shop?.name}
        shopId={shop?.id}
        showBell={profile.role === "owner" || profile.role === "shop_owner"}
      />
      {showWarning && (
        <div className="bg-gold px-3 py-2 text-center text-sm font-bold text-[#0b1220]">
          ⚠ اشتراكك قرب ينتهي — باقي {left} يوم، ينتهي في{" "}
          {shop!.subscription_end_date}
        </div>
      )}
      {!shop && profile.role === "owner" && (
        <div className="mx-auto mt-4 w-full max-w-2xl px-3">
          <div className="rounded-2xl border border-gold/50 bg-card p-4 text-sm text-slate-300">
            أنت المالك — اختر محلًا من 3PLUS Control لمعاينة برنامج المحل، أو
            أنشئ محلًا جديدًا.
          </div>
        </div>
      )}
      <main className="mx-auto w-full max-w-2xl px-3 pt-3">{children}</main>
      <BottomNav />
    </div>
  );
}
