"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import { Btn, Card, Field } from "@/components/ui";

export default function LoginPage() {
  const { t, lang, setLang } = useLang();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setError(t("login_error"));
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy px-3 py-8 text-slate-100">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="text-4xl font-black tracking-wide text-gold">3PLUS</div>
          <p className="mt-2 text-sm text-slate-400">{t("login_subtitle")}</p>
        </div>
        <Card>
          <h1 className="mb-4 text-lg font-black text-gold">{t("login_title")}</h1>
          <form onSubmit={submit} className="space-y-3">
            <Field label={t("email")}>
              <input
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
              />
            </Field>
            <Field label={t("password")}>
              <input
                type="password"
                dir="ltr"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </Field>
            {error && (
              <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-red-300">
                {error}
              </p>
            )}
            <Btn type="submit" disabled={busy} className="w-full">
              {busy ? t("loading") : t("login_btn")}
            </Btn>
          </form>
          <div className="mt-4 flex items-center justify-between text-sm">
            <Link href="/forgot-password" className="font-bold text-gold">
              {t("forgot_password")}
            </Link>
            <Link href="/setup" className="text-slate-400">
              {t("setup_title")}
            </Link>
          </div>
        </Card>
        <button
          onClick={() => setLang(lang === "ar" ? "en" : "ar")}
          className="mx-auto mt-4 block rounded-full border border-gold/60 px-4 py-2 text-xs font-bold text-gold"
        >
          {lang === "ar" ? "EN / العربية" : "العربية / EN"}
        </button>
      </div>
    </div>
  );
}
