"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import { Btn, Card, Field } from "@/components/ui";

export default function ResetPasswordPage() {
  const { t } = useLang();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  // رابط الاسترجاع من الإيميل يأتي بكود (?code=...) — نبدّله بجلسة أولًا
  // حتى يقبل updateUser كلمة السر الجديدة.
  useEffect(() => {
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        if (code) {
          const supabase = createClient();
          await supabase.auth.exchangeCodeForSession(code);
        }
      } catch {
        /* بلا جلسة صالحة سيُظهر updateUser الخطأ */
      } finally {
        setReady(true);
      }
    })();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError(t("password_min"));
      return;
    }
    if (password !== confirm) {
      setError(t("passwords_mismatch"));
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setError(t("error_generic"));
        return;
      }
      setDone(true);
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
        </div>
        <Card>
          <h1 className="mb-4 text-lg font-black text-gold">
            {t("set_new_password")}
          </h1>
          {!ready ? (
            <p className="text-sm text-slate-400">{t("loading")}</p>
          ) : done ? (
            <div className="space-y-4">
              <p className="rounded-xl border border-ok/50 bg-ok/10 px-3 py-2 text-sm text-green-300">
                {t("password_updated")}
              </p>
              <Link href="/login" className="font-bold text-gold">
                {t("go_to_login")}
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <Field label={t("new_password")}>
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </Field>
              <Field label={t("password_confirm")}>
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
                />
              </Field>
              {error && (
                <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-red-300">
                  {error}
                </p>
              )}
              <Btn type="submit" disabled={busy} className="w-full">
                {busy ? t("loading") : t("save")}
              </Btn>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
