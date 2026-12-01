import { redirect } from "next/navigation";
import { getCurrentUser, getUserProfile } from "@/lib/supabase/server";
import ControlShell from "@/components/ControlShell";

export const dynamic = "force-dynamic";

export default async function ControlLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }
  if (!user) redirect("/login");

  let profile = null;
  try {
    profile = await getUserProfile();
  } catch {
    profile = null;
  }
  if (!profile) redirect("/setup");
  if (profile.role !== "owner") redirect("/shop");

  return <ControlShell>{children}</ControlShell>;
}
