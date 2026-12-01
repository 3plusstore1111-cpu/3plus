"use client";

import { useState } from "react";
import { useLang } from "@/lib/i18n";
import type { Shop } from "@/lib/types";
import { Btn, Card, EmptyState, Field } from "@/components/ui";

export default function BackupClient({ shops }: { shops: Shop[] }) {
  const { t } = useLang();
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [backupSummary, setBackupSummary] = useState("");

  async function runBackup() {
    setError("");
    setMsg("");
    setBackupSummary("");
    setBusy(true);
    try {
      const res = await fetch("/api/backup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t("backup_failed"));
        return;
      }
      const b = data.backup;
      setBackupSummary(
        b
          ? `${t("backup_done")} — ${b.succeeded ?? 0}/${b.total_shops ?? 0}`
          : t("backup_done"),
      );
      setMsg(t("backup_done"));
    } catch {
      setError(t("backup_failed"));
    } finally {
      setBusy(false);
    }
  }

  async function importFile(file: File | null) {
    if (!file) return;
    setError("");
    setMsg("");
    setImportBusy(true);
    try {
      const text = await file.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        setError(t("invalid_file"));
        return;
      }
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t("error_generic"));
        return;
      }
      setMsg(t("import_done"));
    } catch {
      setError(t("error_generic"));
    } finally {
      setImportBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-black text-gold">{t("backup_restore")}</h1>

      {msg && (
        <p className="rounded-xl border border-ok/50 bg-ok/10 px-3 py-2 text-sm text-green-300">
          {msg}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      <Card>
        <h2 className="mb-3 font-black text-slate-100">{t("backup_restore")}</h2>
        <Btn onClick={runBackup} disabled={busy} className="w-full">
          {busy ? t("loading") : t("run_backup_now")}
        </Btn>
        {backupSummary && (
          <p className="mt-2 text-sm text-slate-300">{backupSummary}</p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          {t("backup_auto_note")}
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-black text-slate-100">{t("export")}</h2>
        {shops.length === 0 ? (
          <EmptyState text={t("no_shops")} />
        ) : (
          <ul className="space-y-2">
            {shops.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-line bg-navy2 px-3 py-2.5"
              >
                <span className="text-sm font-bold text-slate-100">{s.name}</span>
                <a
                  href={`/api/export?shopId=${s.id}`}
                  className="rounded-xl bg-gold px-4 py-2 text-sm font-bold text-[#0b1220]"
                >
                  {t("download_export")}
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 font-black text-slate-100">{t("import")}</h2>
        <Field label={t("import_file")} hint={t("import_hint")}>
          <input
            type="file"
            accept="application/json,.json"
            disabled={importBusy}
            onChange={(e) => importFile(e.target.files?.[0] ?? null)}
          />
        </Field>
        {importBusy && <p className="mt-2 text-sm text-slate-400">{t("loading")}</p>}
      </Card>
    </div>
  );
}
