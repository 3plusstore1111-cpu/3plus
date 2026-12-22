import { createClient as createAdminClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  generateVAPIDKeys,
  sendNotification,
  setVapidDetails,
} from "web-push";

/** عميل خدمة (service role) — للسيرفر فقط */
export function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createAdminClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

/**
 * مفاتيح VAPID لإشعارات التليفون: تُولَّد مرة واحدة وتُحفظ في
 * app_settings (جدول المالك فقط — لا يقرأه المستخدمون).
 */
export async function getVapidKeys(
  admin: SupabaseClient,
): Promise<VapidKeys | null> {
  const { data } = await admin
    .from("app_settings")
    .select("value")
    .eq("key", "vapid_keys")
    .maybeSingle();
  const existing = data?.value as VapidKeys | undefined;
  if (existing?.publicKey && existing?.privateKey) return existing;
  const keys = generateVAPIDKeys();
  const value: VapidKeys = {
    publicKey: keys.publicKey,
    privateKey: keys.privateKey,
  };
  const { error } = await admin
    .from("app_settings")
    .upsert({ key: "vapid_keys", value });
  if (error) return null;
  return value;
}

export function configureWebPush(keys: VapidKeys) {
  setVapidDetails(
    process.env.VAPID_SUBJECT?.trim() || "mailto:support@3plus.app",
    keys.publicKey,
    keys.privateKey,
  );
}

export { sendNotification };
