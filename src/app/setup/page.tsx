"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import { Btn, Card, Field } from "@/components/ui";

export default function SetupPage() {
  const { t } = useLang();
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // إن وُجد مالك بالفعل، لا يبقى هنا — يوجَّه للدخول.
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/setup");
        const data = await res.json();
        if (data.ownerExists) {
          router.replace("/login");
          return;
        }
        if (data.error) setError(data.error);
      } catch {
        setError(t("error_generic"));
      } finally {
        setChecking(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError(t("password_min"));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t("error_generic"));
        return;
      }
      // إنشاء الحساب عبر الـ API لا ينشئ جلسة — نسجّل دخولًا بالبيانات نفسها.
      const supabase = createClient();
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (loginError) {
        router.replace("/login");
        return;
      }
      router.push("/control");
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
          <p className="mt-2 text-sm text-slate-400">{t("setup_subtitle")}</p>
        </div>
        <Card>
          <h1 className="mb-4 text-lg font-black text-gold">{t("setup_title")}</h1>
          {checking ? (
            <p className="text-sm text-slate-400">{t("checking")}</p>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <Field label={t("full_name")}>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                />
              </Field>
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
                  autoComplete="new-password"
                />
              </Field>
              {error && (
                <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-red-300">
                  {error}
                </p>
              )}
              <Btn type="submit" disabled={busy} className="w-full">
                {busy ? t("loading") : t("create_owner")}
              </Btn>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
