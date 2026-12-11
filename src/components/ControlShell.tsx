"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useLang, type DictKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui";

/** أقسام 3PLUS Control — قائمة جانبية (المزيد) بدل الشريط الأفقي */
export const CONTROL_SECTIONS: { href: string; key: DictKey }[] = [
  { href: "/control", key: "owner_dashboard" },
  { href: "/control/shops", key: "manage_shops" },
  { href: "/control/users", key: "users_permissions" },
  { href: "/control/colors", key: "colors_templates" },
  { href: "/control/order", key: "section_order" },
  { href: "/control/subscriptions", key: "subscriptions" },
  { href: "/control/updates", key: "updates_support" },
  { href: "/control/features", key: "features" },
  { href: "/control/preview", key: "client_preview" },
  { href: "/control/log", key: "staff_log_control" },
  { href: "/control/tickets", key: "support_tickets" },
  { href: "/control/package", key: "update_package" },
  { href: "/control/backup", key: "backup_restore" },
];

export default function ControlShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { t, lang, setLang } = useLang();

  return (
    <div className="min-h-screen bg-navy text-slate-100">
      <header className="sticky top-0 z-40 border-b border-line bg-navy/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-3 py-2.5">
          <button
            onClick={() => setOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/60 text-gold"
            aria-label={t("nav_more")}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="text-center">
            <div className="text-xl font-black leading-none text-gold">
              {t("control_title")}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={() => setLang(lang === "ar" ? "en" : "ar")}
              className="rounded-full border border-gold/60 px-3 py-2 text-xs font-bold text-gold"
            >
              {lang === "ar" ? "EN" : "عربي"}
            </button>
            <Link
              href="/shop"
              className="rounded-full border border-line px-3 py-2 text-xs font-bold text-slate-200"
            >
              {t("back_to_shop")}
            </Link>
          </div>
        </div>
      </header>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70"
          onClick={() => setOpen(false)}
        >
          <aside
            className="absolute inset-y-0 start-0 w-72 overflow-y-auto border-e border-line bg-navy2 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-lg font-black text-gold">
                {t("control_title")}
              </span>
              <button
                onClick={() => setOpen(false)}
                className="rounded-full border border-line px-3 py-1 text-slate-300"
              >
                ✕
              </button>
            </div>
            <nav className="space-y-1">
              {CONTROL_SECTIONS.map((s) => {
                const active =
                  s.href === "/control"
                    ? pathname === "/control"
                    : pathname.startsWith(s.href);
                return (
                  <Link
                    key={s.href}
                    href={s.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "block rounded-xl px-3 py-2.5 text-sm font-bold",
                      active
                        ? "bg-gold text-[#0b1220]"
                        : "text-slate-200 hover:bg-card",
                    )}
                  >
                    {t(s.key)}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <main className="mx-auto w-full max-w-4xl px-3 py-4">{children}</main>
    </div>
  );
}
