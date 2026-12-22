"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card, EmptyState } from "@/components/ui";

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string | null;
  repair_id: string | null;
  created_at: string;
  read: boolean;
}

function urlBase64ToUint8Array(base64String: string): BufferSource {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

export default function NotificationsClient({
  shopId,
  notifications,
}: {
  shopId: string;
  notifications: NotificationRow[];
}) {
  const { t } = useLang();
  const router = useRouter();
  const [pushState, setPushState] = useState<
    "unknown" | "on" | "off" | "unsupported" | "nokey"
  >("unknown");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        setPushState("unsupported");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          setPushState("on");
          return;
        }
        const res = await fetch("/api/push/public-key");
        const { publicKey } = await res.json().catch(() => ({}));
        setPushState(publicKey ? "off" : "nokey");
      } catch {
        setPushState("unsupported");
      }
    })();
  }, []);

  async function enablePush() {
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setBusy(false);
        return;
      }
      const res = await fetch("/api/push/public-key");
      const { publicKey } = await res.json();
      if (!publicKey) throw new Error("no key");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const json = sub.toJSON();
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("no user");
      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: user.id,
          shop_id: shopId,
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh ?? "",
          auth: json.keys?.auth ?? "",
        },
        { onConflict: "endpoint" },
      );
      if (error) throw error;
      setPushState("on");
    } catch {
      alert(t("error_generic"));
    } finally {
      setBusy(false);
    }
  }

  async function markAllRead() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    await supabase.from("notification_reads").upsert(
      unread.map((n) => ({ notification_id: n.id, user_id: user.id })),
      { onConflict: "notification_id,user_id" },
    );
    router.refresh();
  }

  async function markRead(id: string) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from("notification_reads")
      .upsert(
        { notification_id: id, user_id: user.id },
        { onConflict: "notification_id,user_id" },
      );
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-gold">{t("notifications")}</h1>
        {notifications.some((n) => !n.read) && (
          <Btn variant="ghost" onClick={markAllRead}>
            {t("mark_all_read")}
          </Btn>
        )}
      </div>

      <Card className="space-y-2">
        {pushState === "on" ? (
          <div className="text-sm font-bold text-emerald-300">
            ✓ {t("phone_notifications_on")}
          </div>
        ) : (
          <>
            <Btn
              className="w-full"
              onClick={enablePush}
              disabled={
                busy || pushState === "unsupported" || pushState === "nokey"
              }
            >
              🔔 {t("enable_phone_notifications")}
            </Btn>
            <p className="text-xs text-slate-400">
              {pushState === "nokey"
                ? t("push_not_ready")
                : t("phone_notifications_hint")}
            </p>
          </>
        )}
      </Card>

      {notifications.length === 0 ? (
        <EmptyState text={t("no_notifications")} />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => {
            const inner = (
              <div className="flex items-start gap-2">
                {!n.read && (
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-gold" />
                )}
                <div className="min-w-0">
                  <div className="font-black">{n.title}</div>
                  {n.body && (
                    <div className="text-sm text-slate-300">{n.body}</div>
                  )}
                  <div className="text-xs text-slate-500">
                    {formatDateTime(n.created_at)}
                  </div>
                </div>
              </div>
            );
            return (
              <Card
                key={n.id}
                className={n.read ? "opacity-70" : "border-gold/50"}
              >
                {n.repair_id ? (
                  <Link
                    href={`/shop/maintenance/${n.repair_id}`}
                    onClick={() => void markRead(n.id)}
                  >
                    {inner}
                  </Link>
                ) : (
                  <button
                    className="w-full text-start"
                    onClick={() => void markRead(n.id)}
                  >
                    {inner}
                  </button>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
