import { createClient } from "@/lib/supabase/server";
import { listActivityLog, listShops } from "@/lib/data";
import type { Profile } from "@/lib/types";
import LogClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlLogPage() {
  let logs: Awaited<ReturnType<typeof listActivityLog>> = [];
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  let profiles: Profile[] = [];
  try {
    [logs, shops] = await Promise.all([listActivityLog(undefined, 200), listShops()]);
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("*");
    profiles = (data as Profile[]) ?? [];
  } catch {
    logs = [];
    shops = [];
    profiles = [];
  }
  return <LogClient logs={logs} shops={shops} profiles={profiles} />;
}
