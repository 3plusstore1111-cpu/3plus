import { createClient as createAdminClient } from "@supabase/supabase-js";
import { listCashAccounts } from "@/lib/data";
import { getShopContext, isShopOwner } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import StaffClient, { type CommissionRow } from "./StaffClient";
import type { StaffMember } from "@/lib/commission";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const { profile, shop } = await getShopContext();
  if (!shop || !isShopOwner(profile)) return null;

  const supabase = await createClient();
  const [{ data: commissions }, accounts] = await Promise.all([
    supabase
      .from("employee_commissions")
      .select(
        "id, employee_id, repair_id, amount, basis, rate_value, status, paid_at, created_at, repairs(code, device_type, device_model)",
      )
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: false }),
    listCashAccounts(shop.id),
  ]);

  let staff: StaffMember[] = [];
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (url && key) {
    const admin = createAdminClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data } = await admin
      .from("profiles")
      .select("id, full_name, email, role, commission_type, commission_value")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: true });
    staff = (data as StaffMember[]) ?? [];
  }

  return (
    <StaffClient
      shopId={shop.id}
      staff={staff}
      commissions={(commissions as unknown as CommissionRow[]) ?? []}
      accounts={accounts}
    />
  );
}
