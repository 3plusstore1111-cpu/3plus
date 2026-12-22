import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  adminClient,
  configureWebPush,
  getVapidKeys,
  sendNotification,
} from "@/lib/push-server";

export const dynamic = "force-dynamic";

/**
 * POST /api/push/send — إرسال إشعار تليفون لأصحاب المحل
 * (المالك + صاحب المحل) عدا من قام بالفعل نفسه.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    const shopId = String(body.shopId ?? "");
    const title = String(body.title ?? "3PLUS");
    const text = String(body.body ?? "");
    const url = String(body.url ?? "/shop/notifications");
    if (!shopId) return NextResponse.json({ sent: 0 });

    const admin = adminClient();
    if (!admin) return NextResponse.json({ sent: 0 });

    // التأكد أن الطالب ينتمي للمحل أو هو المالك
    const { data: me } = await admin
      .from("profiles")
      .select("role, shop_id")
      .eq("id", user.id)
      .single();
    if (!me || (me.role !== "owner" && me.shop_id !== shopId)) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    // المستقبِلون: مالك البرنامج + صاحب هذا المحل
    const { data: recipients } = await admin
      .from("profiles")
      .select("id, role, shop_id")
      .or(`role.eq.owner,and(role.eq.shop_owner,shop_id.eq.${shopId})`);
    const recipientIds = (recipients ?? [])
      .map((p) => p.id)
      .filter((id) => id !== user.id);
    if (recipientIds.length === 0) return NextResponse.json({ sent: 0 });

    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("user_id", recipientIds);
    if (!subs || subs.length === 0) return NextResponse.json({ sent: 0 });

    const keys = await getVapidKeys(admin);
    if (!keys) return NextResponse.json({ sent: 0 });
    configureWebPush(keys);

    const payload = JSON.stringify({ title, body: text, url });
    let sent = 0;
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload,
          );
          sent += 1;
        } catch (err) {
          const status = (err as { statusCode?: number })?.statusCode;
          if (status === 404 || status === 410) {
            await admin.from("push_subscriptions").delete().eq("id", sub.id);
          }
        }
      }),
    );
    return NextResponse.json({ sent });
  } catch {
    return NextResponse.json({ sent: 0 });
  }
}
