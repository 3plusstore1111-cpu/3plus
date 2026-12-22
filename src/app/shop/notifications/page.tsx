import { getShopContext, isShopOwner } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import NotificationsClient, {
  type NotificationRow,
} from "./NotificationsClient";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const { profile, shop } = await getShopContext();
  if (!shop || !isShopOwner(profile)) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: notifs }, { data: reads }] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, type, title, body, repair_id, created_at")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false })
      .limit(100),
    user
      ? supabase
          .from("notification_reads")
          .select("notification_id")
          .eq("user_id", user.id)
      : Promise.resolve({ data: [] as { notification_id: string }[] }),
  ]);
  const readIds = new Set((reads ?? []).map((r) => r.notification_id));
  const rows: NotificationRow[] = (notifs ?? []).map((n) => ({
    ...n,
    read: readIds.has(n.id),
  }));
  return <NotificationsClient shopId={shop.id} notifications={rows} />;
}
