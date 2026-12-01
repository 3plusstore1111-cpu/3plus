import { createClient } from "@/lib/supabase/server";
import UpdatesClient from "./Client";

export const dynamic = "force-dynamic";

function readValue(row: { value: unknown } | null | undefined): string {
  if (!row) return "";
  const v = row.value;
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && typeof (v as { value?: unknown }).value === "string") {
    return (v as { value: string }).value;
  }
  return "";
}

export default async function ControlUpdatesPage() {
  let supportPhone = "";
  let supportWhatsapp = "";
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("app_settings")
      .select("key, value")
      .in("key", ["support_phone", "support_whatsapp"]);
    for (const row of data ?? []) {
      if (row.key === "support_phone") supportPhone = readValue(row);
      if (row.key === "support_whatsapp") supportWhatsapp = readValue(row);
    }
  } catch {
    supportPhone = "";
    supportWhatsapp = "";
  }
  return (
    <UpdatesClient
      initialPhone={supportPhone}
      initialWhatsapp={supportWhatsapp}
    />
  );
}
