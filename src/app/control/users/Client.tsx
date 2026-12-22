"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";
import type { Profile, Shop } from "@/lib/types";
import { SHOP_SECTIONS } from "@/lib/sections";
import { Badge, Btn, Card, EmptyState, Field, Modal } from "@/components/ui";

type RoleChoice = "shop_owner" | "employee";

export default function UsersClient({
  profiles,
  shops,
}: {
  profiles: Profile[];
  shops: Shop[];
}) {
  const { t } = useLang();
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetting, setResetting] = useState<Profile | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [role, setRole] = useState<RoleChoice>("employee");
  const [shopId, setShopId] = useState("");
  const [hideProfits, setHideProfits] = useState(true);
  const [showPartsCost, setShowPartsCost] = useState(false);
  const [commissionType, setCommissionType] = useState("none");
  const [commissionValue, setCommissionValue] = useState(0);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [editPerms, setEditPerms] = useState<Record<string, boolean>>({});
  const [editCommissionType, setEditCommissionType] = useState("none");
  const [editCommissionValue, setEditCommissionValue] = useState(0);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Profile | null>(null);

  const shopName = (id: string | null) =>
    shops.find((s) => s.id === id)?.name ?? t("unknown_shop");

  const roleLabel = (r: string) =>
    r === "owner" ? t("owner_role") : r === "shop_owner" ? t("shop_owner") : t("employee");

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    if (password.length < 6) {
      setError(t("password_min"));
      return;
    }
    if (password !== confirmPassword) {
      setError(t("passwords_mismatch"));
      return;
    }
    setBusy(true);
    try {
      const permissions: Record<string, boolean> = {
        hide_profits: hideProfits,
        show_parts_cost: showPartsCost,
      };
      const res = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          role,
          shop_id: shopId,
          full_name: fullName.trim(),
          permissions,
          commission_type: commissionType,
          commission_value: commissionType === "none" ? 0 : commissionValue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t("error_generic"));
        return;
      }
      setMsg(t("user_created"));
      setFullName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setShowForm(false);
      router.refresh();
    } catch {
      setError(t("error_generic"));
    } finally {
      setBusy(false);
    }
  }

  function openEdit(p: Profile) {
    setEditing(p);
    setEditPerms({ ...(p.permissions ?? {}) });
    setEditCommissionType(p.commission_type ?? "none");
    setEditCommissionValue(Number(p.commission_value ?? 0));
  }

  async function savePerms(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError("");
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        permissions: editPerms,
        commission_type: editCommissionType,
        commission_value:
          editCommissionType === "none" ? 0 : editCommissionValue,
      })
      .eq("id", editing.id);
    if (error) {
      // أعمدة العمولة قد لا تكون موجودة قبل تحديث 0010:
      // نحفظ الصلاحيات على الأقل وننبّه المالك
      const { error: retryError } = await supabase
        .from("profiles")
        .update({ permissions: editPerms })
        .eq("id", editing.id);
      if (retryError) {
        setError(retryError.message);
        return;
      }
      setMsg(t("db_update_needed"));
      setEditing(null);
      router.refresh();
      return;
    }
    setMsg(t("saved"));
    setEditing(null);
    router.refresh();
  }

  async function deleteUser() {
    if (!deleting) return;
    setError("");
    const res = await fetch("/api/admin/create-user", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: deleting.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || t("error_generic"));
      return;
    }
    setMsg(t("user_deleted"));
    setDeleting(null);
    router.refresh();
  }

  function openReset(p: Profile) {
    setResetting(p);
    setNewPassword("");
    setConfirmNewPassword("");
    setResetError("");
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetting) return;
    setResetError("");
    if (newPassword.length < 6) {
      setResetError(t("password_min"));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setResetError(t("passwords_mismatch"));
      return;
    }
    setResetBusy(true);
    try {
      const res = await fetch("/api/admin/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: resetting.id, password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResetError(data.error || t("error_generic"));
        return;
      }
      setMsg(t("password_updated"));
      setResetting(null);
      setNewPassword("");
      setConfirmNewPassword("");
    } catch {
      setResetError(t("error_generic"));
    } finally {
      setResetBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-gold">{t("users_permissions")}</h1>
        <Btn onClick={() => setShowForm(true)}>{t("create_user")}</Btn>
      </div>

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

      {showForm && (
        <Card>
          <form onSubmit={createUser} className="space-y-3">
            <Field label={t("full_name")}>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </Field>
            <Field label={t("email")}>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label={t("password")}>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label={t("password_confirm")}>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label={t("role")}>
              <select value={role} onChange={(e) => setRole(e.target.value as RoleChoice)}>
                <option value="employee">{t("employee")}</option>
                <option value="shop_owner">{t("shop_owner")}</option>
              </select>
            </Field>
            <Field label={t("shop")}>
              <select value={shopId} onChange={(e) => setShopId(e.target.value)} required>
                <option value="">{t("select_shop")}</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={hideProfits}
                onChange={(e) => setHideProfits(e.target.checked)}
                className="h-4 w-4"
                style={{ width: "1rem" }}
              />
              {t("hide_profits")}
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={showPartsCost}
                onChange={(e) => setShowPartsCost(e.target.checked)}
                className="h-4 w-4"
                style={{ width: "1rem" }}
              />
              {t("show_parts_cost")}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("commission")}>
                <select
                  value={commissionType}
                  onChange={(e) => setCommissionType(e.target.value)}
                >
                  <option value="none">{t("commission_none")}</option>
                  <option value="percent_profit">
                    {t("commission_percent_profit")}
                  </option>
                  <option value="percent_service">
                    {t("commission_percent_service")}
                  </option>
                  <option value="fixed">{t("commission_fixed")}</option>
                </select>
              </Field>
              {commissionType !== "none" && (
                <Field label={t("commission_value")}>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={commissionValue || ""}
                    onChange={(e) =>
                      setCommissionValue(Number(e.target.value))
                    }
                  />
                </Field>
              )}
            </div>
            <div className="flex gap-2">
              <Btn type="submit" disabled={busy} className="flex-1">
                {busy ? t("loading") : t("create_user")}
              </Btn>
              <Btn variant="ghost" onClick={() => setShowForm(false)}>
                {t("cancel")}
              </Btn>
            </div>
          </form>
        </Card>
      )}

      {profiles.length === 0 ? (
        <EmptyState text={t("no_users")} />
      ) : (
        <div className="space-y-3">
          {profiles.map((p) => (
            <Card key={p.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-black text-slate-100">
                    {p.full_name || p.email}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">{p.email}</div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    {p.shop_id ? shopName(p.shop_id) : "—"}
                  </div>
                </div>
                <Badge color={p.role === "owner" ? "#f3c545" : "#38bdf8"}>
                  {roleLabel(p.role)}
                </Badge>
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {t("hide_profits")}:{" "}
                {p.permissions?.hide_profits ? t("yes") : t("no")}
                {" • "}
                {t("show_parts_cost")}:{" "}
                {p.permissions?.show_parts_cost ? t("yes") : t("no")}
                {p.commission_type && p.commission_type !== "none" && (
                  <>
                    {" • "}
                    {t("commission")}: {Number(p.commission_value ?? 0)}
                    {p.commission_type === "fixed" ? "" : "٪"}
                  </>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Btn variant="ghost" onClick={() => openEdit(p)}>
                  {t("permissions")}
                </Btn>
                <Btn variant="ghost" onClick={() => openReset(p)}>
                  {t("change_password")}
                </Btn>
                {p.role !== "owner" && (
                  <Btn variant="danger" onClick={() => setDeleting(p)}>
                    {t("delete")}
                  </Btn>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={t("permissions")} onClose={() => setEditing(null)}>
          <form onSubmit={savePerms} className="space-y-3">
            <p className="text-sm font-bold text-slate-200">
              {editing.full_name || editing.email}
            </p>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={Boolean(editPerms.hide_profits)}
                onChange={(e) =>
                  setEditPerms({ ...editPerms, hide_profits: e.target.checked })
                }
                className="h-4 w-4"
                style={{ width: "1rem" }}
              />
              {t("hide_profits")}
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={Boolean(editPerms.show_parts_cost)}
                onChange={(e) =>
                  setEditPerms({
                    ...editPerms,
                    show_parts_cost: e.target.checked,
                  })
                }
                className="h-4 w-4"
                style={{ width: "1rem" }}
              />
              {t("show_parts_cost")}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("commission")}>
                <select
                  value={editCommissionType}
                  onChange={(e) => setEditCommissionType(e.target.value)}
                >
                  <option value="none">{t("commission_none")}</option>
                  <option value="percent_profit">
                    {t("commission_percent_profit")}
                  </option>
                  <option value="percent_service">
                    {t("commission_percent_service")}
                  </option>
                  <option value="fixed">{t("commission_fixed")}</option>
                </select>
              </Field>
              {editCommissionType !== "none" && (
                <Field label={t("commission_value")}>
                  <input
                    type="number"
                    inputMode="decimal"
                    value={editCommissionValue || ""}
                    onChange={(e) =>
                      setEditCommissionValue(Number(e.target.value))
                    }
                  />
                </Field>
              )}
            </div>
            <div>
              <div className="mb-2 text-sm font-bold text-slate-300">
                {t("section_permissions")}
              </div>
              <div className="space-y-2">
                {SHOP_SECTIONS.map((s) => {
                  const key = `allow_${s.id}`;
                  return (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 text-sm text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={editPerms[key] !== false}
                        onChange={(e) =>
                          setEditPerms({ ...editPerms, [key]: e.target.checked })
                        }
                        className="h-4 w-4"
                        style={{ width: "1rem" }}
                      />
                      {t(s.key)}
                    </label>
                  );
                })}
              </div>
            </div>
            <Btn type="submit" className="w-full">
              {t("save")}
            </Btn>
          </form>
        </Modal>
      )}

      {resetting && (
        <Modal title={t("change_password")} onClose={() => setResetting(null)}>
          <form onSubmit={resetPassword} className="space-y-3">
            <p className="text-sm font-bold text-slate-200">
              {resetting.full_name || resetting.email}
            </p>
            <Field label={t("new_password")}>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label={t("password_confirm")}>
              <input
                type="password"
                required
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                dir="ltr"
              />
            </Field>
            {resetError && (
              <p className="rounded-xl border border-danger/50 bg-danger/10 px-3 py-2 text-sm text-red-300">
                {resetError}
              </p>
            )}
            <div className="flex gap-2">
              <Btn type="submit" disabled={resetBusy} className="flex-1">
                {resetBusy ? t("loading") : t("save")}
              </Btn>
              <Btn variant="ghost" onClick={() => setResetting(null)}>
                {t("cancel")}
              </Btn>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal title={t("confirm_delete")} onClose={() => setDeleting(null)}>
          <p className="text-sm text-slate-300">{t("delete_user_confirm")}</p>
          <p className="mt-1 text-sm font-bold text-slate-100">
            {deleting.full_name || deleting.email}
          </p>
          <div className="mt-4 flex gap-2">
            <Btn variant="danger" onClick={deleteUser} className="flex-1">
              {t("delete")}
            </Btn>
            <Btn variant="ghost" onClick={() => setDeleting(null)}>
              {t("cancel")}
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}
