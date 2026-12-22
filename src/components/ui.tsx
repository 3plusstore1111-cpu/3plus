"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useLang, type DictKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import NotificationBell from "@/components/NotificationBell";

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-card p-4 shadow-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Btn({
  children,
  onClick,
  href,
  variant = "gold",
  type = "button",
  disabled,
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: "gold" | "ghost" | "danger" | "dark";
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  const cls = cn(
    "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:opacity-50",
    variant === "gold" && "bg-gold text-[#0b1220] hover:bg-[#ffd95e]",
    variant === "ghost" &&
      "border border-line bg-navy2 text-slate-200 hover:border-gold",
    variant === "danger" && "bg-danger text-white hover:bg-red-500",
    variant === "dark" && "bg-navy2 text-slate-200 border border-line",
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={cls}>
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-300">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function StatCard({
  label,
  value,
  sub,
  color = "#f3c545",
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-card p-3 text-center">
      <div className="text-2xl font-black" style={{ color }}>
        {value}
      </div>
      <div className="mt-0.5 text-xs font-semibold text-slate-400">{label}</div>
      {sub && <div className="text-[11px] text-slate-500">{sub}</div>}
    </div>
  );
}

export function Badge({
  children,
  color = "#f3c545",
}: {
  children: ReactNode;
  color?: string;
}) {
  return (
    <span
      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-bold"
      style={{ color, border: `1px solid ${color}55`, background: `${color}14` }}
    >
      {children}
    </span>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-navy2 p-6 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center py-8">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-gold" />
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-navy2 p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-black text-gold">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-full border border-line px-3 py-1 text-slate-300"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** هيدر برنامج المحل: ترس الإعدادات + تبديل اللغة + عنوان 3PLUS */
/** زر المظهر فاتح/داكن — الاختيار يُحفظ على الجهاز، والداكن هو الافتراضي */
export function ThemeToggle() {
  const { t } = useLang();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    setTheme(
      document.documentElement.dataset.theme === "light" ? "light" : "dark",
    );
  }, []);
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (next === "light") document.documentElement.dataset.theme = "light";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem("3plus-theme", next);
    } catch {
      // التخزين غير متاح — يبقى الاختيار لهذه الجلسة فقط
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta)
      meta.setAttribute("content", next === "light" ? "#f6f4ee" : "#0b1220");
  }
  return (
    <button
      onClick={toggleTheme}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/60 text-gold"
      aria-label={t("theme_toggle")}
    >
      {theme === "dark" ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}

export function ShopHeader({
  shopName,
  shopId,
  showBell,
}: {
  shopName?: string | null;
  shopId?: string | null;
  showBell?: boolean;
}) {
  const { lang, setLang, t } = useLang();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-navy/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-3 py-2.5">
        <Link
          href="/shop/settings"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/60 text-gold"
          aria-label={t("settings")}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </Link>
        <div className="min-w-0 text-center">
          <div className="text-2xl font-black leading-none tracking-wide text-gold">
            3PLUS
          </div>
          {shopName && (
            <div className="mt-0.5 truncate text-[11px] text-slate-400">{shopName}</div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {showBell && shopId && <NotificationBell shopId={shopId} />}
          <ThemeToggle />
          <button
            onClick={() => setLang(lang === "ar" ? "en" : "ar")}
            className="rounded-full border border-gold/60 px-3 py-2 text-xs font-bold text-gold"
          >
            {lang === "ar" ? "EN / العربية" : "العربية / EN"}
          </button>
        </div>
      </div>
    </header>
  );
}

const NAV_ITEMS: { href: string; key: DictKey; icon: ReactNode }[] = [
  {
    href: "/shop",
    key: "nav_home",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V21h14V9.5" />
      </svg>
    ),
  },
  {
    href: "/shop/maintenance",
    key: "nav_maintenance",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14.7 6.3a4.5 4.5 0 0 0-6 6L3 18l3 3 5.7-5.7a4.5 4.5 0 0 0 6-6L14 13l-3-3 3.7-3.7z" />
      </svg>
    ),
  },
  {
    href: "/shop/accounts",
    key: "nav_accounts",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M20 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z" />
        <path d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v2" />
        <circle cx="12" cy="13" r="2" />
      </svg>
    ),
  },
  {
    href: "/shop/more",
    key: "nav_more",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    ),
  },
];

/** الشريط السفلي: الرئيسية، الصيانة، الحسابات، المزيد */
export function BottomNav() {
  const pathname = usePathname();
  const { t } = useLang();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-navy/95 backdrop-blur">
      <div className="mx-auto grid w-full max-w-2xl grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/shop"
              ? pathname === "/shop"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-w-0 flex-col items-center gap-0.5 overflow-hidden py-2.5 text-[11px] font-bold",
                active ? "text-gold" : "text-slate-400",
              )}
            >
              {item.icon}
              <span className="truncate">{t(item.key)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
