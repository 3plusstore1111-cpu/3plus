"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** جرس الإشعارات في الهيدر مع عدد غير المقروء */
export default function NotificationBell({ shopId }: { shopId: string }) {
  const [unread, setUnread] = useState(0);
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;
        const [{ data: notifs }, { data: reads }] = await Promise.all([
          supabase
            .from("notifications")
            .select("id")
            .eq("shop_id", shopId)
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("notification_reads")
            .select("notification_id")
            .eq("user_id", user.id),
        ]);
        if (cancelled) return;
        const readIds = new Set((reads ?? []).map((r) => r.notification_id));
        setUnread((notifs ?? []).filter((n) => !readIds.has(n.id)).length);
      } catch {
        // الجرس لا يعطّل الواجهة أبدًا
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shopId, pathname]);

  return (
    <Link
      href="/shop/notifications"
      className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/60 text-gold"
      aria-label="الإشعارات"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      {unread > 0 && (
        <span className="absolute -top-1 -start-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-black text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
