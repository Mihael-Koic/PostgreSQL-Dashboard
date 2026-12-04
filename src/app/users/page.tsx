"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import {
  Alert,
  Badge,
  EmptyState,
  Modal,
  PageHeader,
  Panel,
  PanelHeader,
  StatCard,
  TableSkeleton,
} from "@/components/ui";
import { useI18n } from "@/lib/i18n";

type RoleInfo = {
  name: string;
  superuser: boolean;
  inherit: boolean;
  create_role: boolean;
  create_db: boolean;
  can_login: boolean;
  replication: boolean;
  bypass_rls: boolean;
  connection_limit: number;
  valid_until: string | null;
  member_of: string[];
};

type RolesResponse = {
  success: boolean;
  roles: RoleInfo[];
  currentUser: string;
  isSuperuser: boolean;
  error?: string;
};

type CreateRoleForm = {
  name: string;
  password: string;
  canLogin: boolean;
  superuser: boolean;
  createDb: boolean;
  createRole: boolean;
  connectionLimit: number;
};

const emptyForm: CreateRoleForm = {
  name: "",
  password: "",
  canLogin: true,
  superuser: false,
  createDb: false,
  createRole: false,
  connectionLimit: -1,
};

function isSystemRole(name: string) {
  return name.startsWith("pg_");
}

function RoleAttributes({ role }: { role: RoleInfo }) {
  const { t } = useI18n();
  const attributes = [
    role.superuser && { label: "SUPERUSER", tone: "red" as const },
    role.can_login && { label: "LOGIN", tone: "green" as const },
    role.create_db && { label: "CREATEDB", tone: "blue" as const },
    role.create_role && { label: "CREATEROLE", tone: "blue" as const },
    role.replication && { label: "REPLICATION", tone: "amber" as const },
    role.bypass_rls && { label: "BYPASSRLS", tone: "amber" as const },
  ].filter(Boolean) as { label: string; tone: "red" | "green" | "blue" | "amber" }[];

  if (attributes.length === 0) {
    return <span className="text-[11px] text-[var(--muted-3)]">{t("No privileges")}</span>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {attributes.map((attribute) => (
        <Badge key={attribute.label} tone={attribute.tone}>
          {attribute.label}
        </Badge>
      ))}
    </div>
  );
}

export default function UsersPage() {
  const { locale, t } = useI18n();
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [currentUser, setCurrentUser] = useState("");
  const [isSuperuser, setIsSuperuser] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateRoleForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [passwordRole, setPasswordRole] = useState<RoleInfo | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const [busyRole, setBusyRole] = useState<string | null>(null);

  const loadRoles = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch("/api/roles", { cache: "no-store" });
      const result = (await response.json()) as RolesResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not load roles."));
      }

      setRoles(result.roles);
      setCurrentUser(result.currentUser);
      setIsSuperuser(result.isSuperuser);
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not load roles."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const filteredRoles = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return roles;

    return roles.filter((role) =>
      `${role.name} ${role.member_of.join(" ")}`.toLowerCase().includes(query),
    );
  }, [roles, search]);

  const stats = useMemo(
    () => ({
      total: roles.length,
      superusers: roles.filter((role) => role.superuser).length,
      login: roles.filter((role) => role.can_login).length,
      noLogin: roles.filter((role) => !role.can_login).length,
    }),
    [roles],
  );

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not create role."));
      }

      setMessage(t(result.message));
      setShowCreate(false);
      setForm(emptyForm);
      await loadRoles();
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not create role."));
    } finally {
      setSaving(false);
    }
  }

  async function updateRole(
    role: RoleInfo,
    payload: Record<string, unknown>,
    successMessage: string,
  ) {
    setBusyRole(role.name);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/roles", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: role.name, ...payload }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not update role."));
      }

      setMessage(t(successMessage));
      await loadRoles();
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not update role."));
    } finally {
      setBusyRole(null);
    }
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!passwordRole || !newPassword) return;

    await updateRole(
      passwordRole,
      { password: newPassword },
      t('Password updated for "{name}".', { name: passwordRole.name }),
    );

    setPasswordRole(null);
    setNewPassword("");
  }

  async function deleteRole(role: RoleInfo) {
    const confirmed = window.confirm(
      t('Delete role "{name}"?\n\nMake sure the role does not own database objects. This cannot be undone.', { name: role.name }),
    );

    if (!confirmed) return;

    setBusyRole(role.name);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/roles", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: role.name }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not delete role."));
      }

      setMessage(t(result.message));
      await loadRoles();
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not delete role."));
    } finally {
      setBusyRole(null);
    }
  }

  function toggleLogin(role: RoleInfo) {
    updateRole(
      role,
      { canLogin: !role.can_login },
      t(
        role.can_login
          ? 'Role "{name}" can no longer log in.'
          : 'Role "{name}" can now log in.',
        { name: role.name },
      ),
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
        <PageHeader
          title={t("Users & Roles")}
          description={t("Manage PostgreSQL login roles and their privileges.")}
          actions={
            <>
              <button
                onClick={() => loadRoles(true)}
                disabled={loading || refreshing}
                className="flex items-center gap-2 rounded-md border border-[var(--border-4)] px-3 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--panel-2)] disabled:opacity-50"
              >
                <RefreshCw
                  size={14}
                  className={refreshing ? "animate-spin" : ""}
                />
                {t("Refresh")}
              </button>

              <button
                onClick={() => {
                  setError("");
                  setMessage("");
                  setForm(emptyForm);
                  setShowCreate(true);
                }}
                className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)]"
              >
                <Plus size={15} />
                {t("Create role")}
              </button>
            </>
          }
        />

        {error && (
          <Alert tone="error" onClose={() => setError("")}>
            {error}
          </Alert>
        )}

        {message && (
          <Alert tone="success" onClose={() => setMessage("")}>
            {message}
          </Alert>
        )}

        {!isSuperuser && !loading && (
          <Alert tone="warning">
            {t("The dashboard role")} <strong>{currentUser}</strong> {t("is not a superuser. Some actions may be rejected by PostgreSQL.")}
          </Alert>
        )}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("Total roles")}
            value={loading ? "..." : stats.total}
            detail={t("Including system roles")}
            icon={Users}
          />
          <StatCard
            label={t("Superusers")}
            value={loading ? "..." : stats.superusers}
            detail={t("Full administrative access")}
            icon={ShieldCheck}
            accent="text-red-400"
          />
          <StatCard
            label={t("Login roles")}
            value={loading ? "..." : stats.login}
            detail={t("Can open sessions")}
            icon={UserCog}
          />
          <StatCard
            label={t("No login")}
            value={loading ? "..." : stats.noLogin}
            detail={t("Group / service roles")}
            icon={KeyRound}
          />
        </div>

        <Panel>
          <PanelHeader
            title={t("Roles")}
            description={t("{count} shown · connected as {user}", { count: filteredRoles.length, user: currentUser || "—" })}
            actions={
              <div className="relative w-full sm:w-64">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-3)]"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("Search roles...")}
                  className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] py-2 pl-9 pr-3 text-xs text-[var(--fg-strong)] outline-none placeholder:text-[var(--muted-3)] focus:border-[var(--accent)]/60"
                />
              </div>
            }
          />

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="bg-[var(--row)] text-[var(--muted)]">
                <tr>
                  <th className="px-5 py-4 font-medium">{t("Role")}</th>
                  <th className="px-5 py-4 font-medium">{t("Attributes")}</th>
                  <th className="px-5 py-4 font-medium">{t("Member of")}</th>
                  <th className="px-5 py-4 font-medium">{t("Connections")}</th>
                  <th className="px-5 py-4 text-right font-medium">{t("Actions")}</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--border-3)]">
                {loading && <TableSkeleton rows={5} columns={5} />}

                {!loading &&
                  filteredRoles.map((role) => {
                    const protectedRole =
                      isSystemRole(role.name) ||
                      role.name === currentUser ||
                      role.superuser;

                    return (
                      <tr
                        key={role.name}
                        className="transition hover:bg-[var(--panel-2)]"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`flex h-9 w-9 items-center justify-center rounded-md ${
                                role.superuser
                                  ? "bg-red-500/10"
                                  : "bg-[var(--accent)]/10"
                              }`}
                            >
                              <KeyRound
                                size={16}
                                className={
                                  role.superuser
                                    ? "text-red-400"
                                    : "text-[var(--accent)]"
                                }
                              />
                            </div>
                            <div>
                              <div className="font-medium text-[var(--fg-strong)]">
                                {role.name}
                                {role.name === currentUser && (
                                  <span className="ml-2 text-[10px] text-[var(--accent)]">
                                    {t("you")}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[10px] text-[var(--muted-3)]">
                                {role.can_login ? t("Login role") : t("Group role")}
                                {role.valid_until &&
                                  ` · ${t("valid until")} ${new Intl.DateTimeFormat(locale === "hr" ? "hr-HR" : "en-US").format(new Date(role.valid_until))}`}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <RoleAttributes role={role} />
                        </td>

                        <td className="px-5 py-4">
                          {role.member_of.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {role.member_of.map((group) => (
                                <span
                                  key={group}
                                  className="rounded border border-[var(--border-2)] px-1.5 py-0.5 text-[10px] text-[var(--muted-2)]"
                                >
                                  {group}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[var(--muted-3)]">—</span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-[var(--text-2)]">
                          {role.connection_limit === -1
                            ? t("Unlimited")
                            : role.connection_limit}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              onClick={() => toggleLogin(role)}
                              disabled={
                                busyRole === role.name ||
                                isSystemRole(role.name) ||
                                role.name === currentUser
                              }
                              className="rounded-md border border-[var(--border-2)] px-2.5 py-1.5 text-[10px] text-[var(--text-2)] transition hover:bg-[var(--hover)] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              {role.can_login ? t("Disable login") : t("Enable login")}
                            </button>

                            <button
                              onClick={() => {
                                setPasswordRole(role);
                                setNewPassword("");
                              }}
                              disabled={
                                busyRole === role.name || isSystemRole(role.name)
                              }
                              className="rounded-md border border-[var(--border-2)] px-2.5 py-1.5 text-[10px] text-[var(--text-2)] transition hover:bg-[var(--hover)] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              {t("Password")}
                            </button>

                            <button
                              onClick={() => deleteRole(role)}
                              disabled={
                                busyRole === role.name || protectedRole
                              }
                              title={
                                protectedRole
                                  ? t("System, superuser and current roles are protected")
                                  : t("Delete role")
                              }
                              className="rounded-md border border-red-500/20 px-2.5 py-1.5 text-[10px] text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                {!loading && filteredRoles.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      <EmptyState
                        icon={Users}
                        title={t("No roles found")}
                        description={
                          search
                            ? t("No role matches your search.")
                            : t("No roles available.")
                        }
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      {showCreate && (
        <Modal
          title={t("Create role")}
          description={t("Create a PostgreSQL role and choose its capabilities.")}
          onClose={() => !saving && setShowCreate(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                disabled={saving}
                className="rounded-md border border-[var(--border-2)] px-4 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--hover)] disabled:opacity-50"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                form="create-role-form"
                disabled={saving || !form.name.trim()}
                className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <Plus size={14} />
                {saving ? t("Creating...") : t("Create role")}
              </button>
            </>
          }
        >
          <form id="create-role-form" onSubmit={createRole} className="space-y-4">
            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-2)]">
                {t("Role name")}
              </label>
              <input
                autoFocus
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="app_user"
                maxLength={63}
                required
                className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none placeholder:text-[var(--muted-3)] focus:border-[var(--accent)]/60"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-2)]">
                {t("Password")}{" "}
                <span className="font-normal text-[var(--muted-3)]">
                  {t("(optional for non-login roles)")}
                </span>
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
                autoComplete="new-password"
                className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]/60"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-2)]">
                {t("Connection limit")}
              </label>
              <input
                type="number"
                min={-1}
                max={10000}
                value={form.connectionLimit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    connectionLimit: Number(event.target.value),
                  }))
                }
                className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]/60"
              />
              <p className="mt-1 text-[10px] text-[var(--muted-3)]">
                {t("Use -1 for unlimited connections.")}
              </p>
            </div>

            <div className="space-y-2 rounded-md border border-[var(--border-2)] bg-[var(--bg)] p-3">
              {[
                {
                  key: "canLogin" as const,
                  label: t("Can log in"),
                  description: t("Allow this role to open database sessions."),
                },
                {
                  key: "createDb" as const,
                  label: t("Create databases"),
                  description: t("Allow creating new databases."),
                },
                {
                  key: "createRole" as const,
                  label: t("Create roles"),
                  description: t("Allow managing other roles."),
                },
                {
                  key: "superuser" as const,
                  label: t("Superuser"),
                  description: t("Full access, bypasses every permission check."),
                },
              ].map((option) => (
                <label
                  key={option.key}
                  className="flex cursor-pointer items-start gap-3 rounded p-1.5 hover:bg-[var(--panel-2)]"
                >
                  <input
                    type="checkbox"
                    checked={form[option.key]}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        [option.key]: event.target.checked,
                      }))
                    }
                    className="mt-0.5 accent-[#3ecf8e]"
                  />
                  <span>
                    <span className="block text-xs text-[var(--text-2)]">
                      {option.label}
                    </span>
                    <span className="block text-[10px] text-[var(--muted-3)]">
                      {option.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </form>
        </Modal>
      )}

      {passwordRole && (
        <Modal
          title={`${t("Reset password")} · ${passwordRole.name}`}
          description={t("The new password is sent directly to PostgreSQL and is never stored by the dashboard.")}
          onClose={() => !busyRole && setPasswordRole(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setPasswordRole(null)}
                disabled={Boolean(busyRole)}
                className="rounded-md border border-[var(--border-2)] px-4 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--hover)] disabled:opacity-50"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                form="reset-password-form"
                disabled={Boolean(busyRole) || !newPassword}
                className="rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {busyRole ? t("Saving...") : t("Update password")}
              </button>
            </>
          }
        >
          <form
            id="reset-password-form"
            onSubmit={resetPassword}
            className="space-y-4"
          >
            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-2)]">
                {t("New password")}
              </label>
              <input
                autoFocus
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                required
                className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs outline-none focus:border-[var(--accent)]/60"
              />
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
