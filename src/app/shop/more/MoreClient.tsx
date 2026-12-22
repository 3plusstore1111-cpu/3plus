"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import { Btn, Card } from "@/components/ui";

export default function MoreClient({
  hideDashboard,
  inventoryEnabled,
  dueEnabled,
  qrEnabled,
  customersEnabled,
  suppliersEnabled,
  staffEnabled,
}: {
  hideDashboard: boolean;
  inventoryEnabled: boolean;
  dueEnabled: boolean;
  qrEnabled: boolean;
  customersEnabled: boolean;
  suppliersEnabled: boolean;
  staffEnabled: boolean;
}) {
  const { t } = useLang();
  const router = useRouter();

  const items: { href: string; label: string; show: boolean }[] = [
    { href: "/shop/dashboard", label: t("dashboard"), show: !hideDashboard },
    { href: "/shop/closing", label: t("daily_closing"), show: true },
    { href: "/shop/profits", label: t("monthly_profits"), show: !hideDashboard },
    { href: "/shop/log", label: t("maintenance_log"), show: true },
    { href: "/shop/customers", label: t("customer_log"), show: customersEnabled },
    { href: "/shop/inventory", label: t("inventory"), show: inventoryEnabled },
    { href: "/shop/suppliers", label: t("suppliers"), show: suppliersEnabled },
    { href: "/shop/staff", label: t("staff_accounting"), show: staffEnabled },
    { href: "/shop/due", label: t("due_alerts"), show: dueEnabled },
    { href: "/shop/returns", label: t("returns_losses"), show: true },
    { href: "/shop/qr", label: t("qr_tracking"), show: qrEnabled },
    { href: "/shop/support", label: t("support"), show: true },
    { href: "/shop/settings", label: t("settings"), show: true },
  ];

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("nav_more")}</h1>
      <Card className="divide-y divide-line p-0">
        {items
          .filter((i) => i.show)
          .map((i) => (
            <Link
              key={i.href}
              href={i.href}
              className="flex items-center justify-between px-4 py-3 text-sm font-bold"
            >
              <span>{i.label}</span>
              <span className="text-gold">‹</span>
            </Link>
          ))}
      </Card>
      <Btn variant="danger" className="w-full" onClick={logout}>
        {t("logout")}
      </Btn>
    </div>
  );
}
