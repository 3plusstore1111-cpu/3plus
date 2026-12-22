import { createClient as createAdminClient } from "@supabase/supabase-js";
import { listCashAccounts } from "@/lib/data";
import { getShopContext, isShopOwner } from "@/lib/shop-context";
import { createClient } from "@/lib/supabase/server";
import StaffClient, { type CommissionRow } from "./StaffClient";
import type { StaffMember } from "@/lib/commission";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const { profile, shop } = await getShopContext();
  if (!shop || !profile) return null;
  const canPay = isShopOwner(profile);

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
    const { data, error } = await admin
      .from("profiles")
      .select("id, full_name, email, role, commission_type, commission_value")
      .eq("shop_id", shop.id)
      .order("created_at", { ascending: true });
    if (error) {
      // أعمدة العمولة قد لا تكون موجودة قبل تحديث 0010
      const { data: basic } = await admin
        .from("profiles")
        .select("id, full_name, email, role")
        .eq("shop_id", shop.id)
        .order("created_at", { ascending: true });
      staff = ((basic ?? []) as StaffMember[]).map((m) => ({
        ...m,
        commission_type: "none" as const,
        commission_value: 0,
      }));
    } else {
      staff = (data as StaffMember[]) ?? [];
    }
  }

  // الموظف يرى حسابه هو فقط
  if (!canPay) staff = staff.filter((m) => m.id === profile.id);

  return (
    <StaffClient
      shopId={shop.id}
      staff={staff}
      canPay={canPay}
      commissions={(commissions as unknown as CommissionRow[]) ?? []}
      accounts={accounts}
    />
  );
}
