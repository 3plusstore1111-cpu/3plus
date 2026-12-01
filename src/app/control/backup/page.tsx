import { listShops } from "@/lib/data";
import BackupClient from "./Client";

export const dynamic = "force-dynamic";

export default async function ControlBackupPage() {
  let shops: Awaited<ReturnType<typeof listShops>> = [];
  try {
    shops = await listShops();
  } catch {
    shops = [];
  }
  return <BackupClient shops={shops} />;
}
