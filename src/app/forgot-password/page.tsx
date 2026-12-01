"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import { Btn, Card, Field } from "@/components/ui";

export default function ForgotPasswordPage() {
  const { t } = useLang();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: `${window.location.origin}/reset-password` },
      );
      if (error) {
        setError(t("error_generic"));
        return;
      }
      setSent(true);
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
            {t("reset_password")}
          </h1>
          {sent ? (
            <div className="space-y-4">
              <p className="rounded-xl border border-ok/50 bg-ok/10 px-3 py-2 text-sm text-green-300">
                {t("reset_sent")}
              </p>
              <p className="text-sm text-slate-400">{t("reset_sent_hint")}</p>
              <Link href="/login" className="font-bold text-gold">
                {t("back_to_login")}
              </Link>
            </div>
          ) : (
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
              {error && (
                <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-red-300">
                  {error}
                </p>
              )}
              <Btn type="submit" disabled={busy} className="w-full">
                {busy ? t("loading") : t("send_reset_link")}
              </Btn>
              <Link href="/login" className="block text-center text-sm text-slate-400">
                {t("back_to_login")}
              </Link>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
