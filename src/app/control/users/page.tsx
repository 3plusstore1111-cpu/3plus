import { createClient } from "@/lib/supabase/server";
import { listShops } from "@/lib/data";
import type { Profile } from "@/lib/types";
import UsersClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlUsersPage() {
  let profiles: Profile[] = [];
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    profiles = (data as Profile[]) ?? [];
    shops = await listShops();
  } catch {
    profiles = [];
    shops = [];
  }
  return <UsersClient profiles={profiles} shops={shops} />;
}
