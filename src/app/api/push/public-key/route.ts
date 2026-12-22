import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminClient, getVapidKeys } from "@/lib/push-server";

export const dynamic = "force-dynamic";

/** GET /api/push/public-key — المفتاح العام لاشتراك إشعارات التليفون */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = adminClient();
  if (!admin) return NextResponse.json({ publicKey: null });
  const keys = await getVapidKeys(admin);
  return NextResponse.json({ publicKey: keys?.publicKey ?? null });
}
