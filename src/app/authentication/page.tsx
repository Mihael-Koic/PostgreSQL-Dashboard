"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Ban,
  Check,
  Clipboard,
  Code2,
  CircleHelp,
  ExternalLink,
  KeyRound,
  LockKeyhole,
  Mail,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import { useI18n } from "@/lib/i18n";
import {
  Alert,
  Badge,
  EmptyState,
  Modal,
  PageHeader,
  Panel,
  PanelHeader,
  StatCard,
} from "@/components/ui";
import { IDENTITY_RUNTIME_GRANTS_SQL, IDENTITY_SCHEMA_SQL } from "@/lib/identity-sql";

type AuthStatus = {
  success: boolean;
  databaseConfigured: boolean;
  secretConfigured: boolean;
  signupsEnabled: boolean;
  databaseConnected: boolean;
  database?: string | null;
  schemaReady: boolean;
  resetEmailEnabled: boolean;
  oidcEnabled: boolean;
  error?: string;
};

type AuthUser = {
  id: string;
  email: string;
  displayName: string;
  disabledAt: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  activeSessions: number;
  roles: string[];
};

type UserList = {
  success: boolean;
  stats: { total: number; active: number; disabled: number };
  users: AuthUser[];
  total: number;
  page: number;
  pageSize: number;
  error?: string;
};

type DashboardSession = {
  success: boolean;
  session?: { database: string; mode?: "demo" };
};

type AuthTab = "users" | "configuration" | "api";
type UserFilter = "all" | "active" | "disabled";
const PAGE_SIZE = 20;

const fieldClass =
  "w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--fg-strong)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--accent)]";

function formatDate(value: string | null, locale: "en" | "hr", t: (key: string) => string) {
  if (!value) return t("Never");
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString(locale === "hr" ? "hr-HR" : "en-US");
}

export default function AuthenticationPage() {
  const { t, locale } = useI18n();
  const [status, setStatus] = useState<AuthStatus | null>(null);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [stats, setStats] = useState({ total: 0, active: 0, disabled: 0 });
  const [listTotal, setListTotal] = useState(0);
  const [database, setDatabase] = useState("postgres");
  const [isDemo, setIsDemo] = useState(false);
  const [baseUrl, setBaseUrl] = useState("");
  const [tab, setTab] = useState<AuthTab>("users");
  const [authGuideOpen, setAuthGuideOpen] = useState(false);
  const [filter, setFilter] = useState<UserFilter>("all");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState("");
  const [usersError, setUsersError] = useState("");
  const [notice, setNotice] = useState("");
  const [copied, setCopied] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AuthUser | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [detailName, setDetailName] = useState("");
  const [resetPassword, setResetPassword] = useState("");

  const sample = useMemo(
    () => `const AUTH_API = ${JSON.stringify(baseUrl || "https://your-server.example.com/api/identity")};

export async function register(email, password, displayName) {
  const response = await fetch(\`\${AUTH_API}/register\`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, displayName }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Registration failed");
  return result; // Store the token securely; do not put it in localStorage.
}

export async function getCurrentUser(token) {
  const response = await fetch(\`\${AUTH_API}/me\`, {
    headers: { Authorization: \`Bearer \${token}\` },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Session expired");
  return result.user;
}

export async function logout(token) {
  await fetch(\`\${AUTH_API}/logout\`, {
    method: "POST",
    headers: { Authorization: \`Bearer \${token}\` },
  });
}`,
    [baseUrl],
  );

  const filteredUsers = users;
  const pageCount = Math.max(1, Math.ceil(listTotal / PAGE_SIZE));

  const loadUsers = useCallback(async (query: string, currentPage: number, currentFilter: UserFilter) => {
    setUsersLoading(true);
    setUsersError("");

    try {
      const params = new URLSearchParams();
      if (query) params.set("search", query);
      params.set("page", String(currentPage));
      params.set("status", currentFilter);
      const response = await fetch(`/api/identity/admin/users?${params.toString()}`, {
        cache: "no-store",
      });
      const result = (await response.json()) as UserList;

      if (!response.ok || !result.success) {
        throw new Error(t(result.error || "Could not load Auth users."));
      }

      setUsers(result.users);
      setStats(result.stats);
      setListTotal(result.total);
    } catch (cause) {
      setUsersError(cause instanceof Error ? t(cause.message) : t("Could not load Auth users."));
    } finally {
      setUsersLoading(false);
    }
  }, [t]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [sessionResponse, statusResponse] = await Promise.all([
        fetch("/api/auth/session", { cache: "no-store" }),
        fetch("/api/identity/status", { cache: "no-store" }),
      ]);
      const sessionResult = (await sessionResponse.json()) as DashboardSession;
      const statusResult = (await statusResponse.json()) as AuthStatus;

      if (sessionResult.success && sessionResult.session) {
        setDatabase(sessionResult.session.database);
        setIsDemo(sessionResult.session.mode === "demo");
      }

      if (!statusResponse.ok || !statusResult.success) {
        throw new Error(t(statusResult.error || "Could not check Auth API readiness."));
      }

      setStatus(statusResult);
    } catch (cause) {
      setError(cause instanceof Error ? t(cause.message) : t("Could not check Auth API readiness."));
    } finally {
      setLoading(false);
    }

  }, [t]);

  useEffect(() => {
    setBaseUrl(`${window.location.origin}/api/identity`);
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    void loadUsers(appliedSearch, page, filter);
  }, [appliedSearch, filter, loadUsers, page]);

  useEffect(() => {
    if (selectedUser) {
      setDetailName(selectedUser.displayName);
      setResetPassword("");
    }
  }, [selectedUser]);

  const ready = Boolean(
    status?.databaseConfigured &&
      status.secretConfigured &&
      status.databaseConnected &&
      status.schemaReady,
  );

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  async function copyText(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setNotice(t("{label} copied.", { label }));
      setError("");
      window.setTimeout(() => setCopied(""), 1800);
    } catch {
      setError(t("Clipboard access was denied by the browser."));
    }
  }

  async function applySql() {
    if (isDemo) {
      setError(t("Applying Auth SQL is disabled in the demo sandbox."));
      return;
    }

    if (!window.confirm(t('Apply the Auth schema SQL to "{database}"? This creates tables in the connected database.', { database }))) {
      return;
    }

    setApplying(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ database, sql: IDENTITY_SCHEMA_SQL }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(t(result.error || "Could not apply the Auth schema."));
      }

      setNotice(t('Auth schema SQL applied to "{database}".', { database }));
      await Promise.all([
        loadDashboard(),
        loadUsers(appliedSearch, page, filter),
      ]);
    } catch (cause) {
      setError(cause instanceof Error ? t(cause.message) : t("Could not apply the Auth schema."));
    } finally {
      setApplying(false);
    }
  }

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionBusy(true);
    setError("");

    try {
      const response = await fetch("/api/identity/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newEmail,
          displayName: newDisplayName,
          password: newPassword,
        }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(t(result.error || "Could not create the user."));
      }

      setShowCreate(false);
      setNewEmail("");
      setNewDisplayName("");
      setNewPassword("");
      setNotice(t("User created."));
      if (page === 1) {
        await loadUsers(appliedSearch, 1, filter);
      } else {
        setPage(1);
      }
    } catch (cause) {
      setError(cause instanceof Error ? t(cause.message) : t("Could not create the user."));
    } finally {
      setActionBusy(false);
    }
  }

  async function updateUser(
    method: "PATCH" | "DELETE",
    body: Record<string, unknown>,
    successMessage: string,
    closeDetails = false,
  ) {
    if (!selectedUser) return;
    setActionBusy(true);
    setError("");

    try {
      const response = await fetch("/api/identity/admin/users", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, id: selectedUser.id }),
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(t(result.error || "Could not update the user."));
      }

      setNotice(t(successMessage));
      if (closeDetails) setSelectedUser(null);
      await loadUsers(appliedSearch, page, filter);
    } catch (cause) {
      setError(cause instanceof Error ? t(cause.message) : t("Could not update the user."));
    } finally {
      setActionBusy(false);
    }
  }

  async function saveProfile() {
    await updateUser("PATCH", { action: "update-profile", displayName: detailName }, "User profile updated.", true);
  }

  async function savePassword() {
    await updateUser(
      "PATCH",
      { action: "reset-password", password: resetPassword },
      "Password changed and existing sessions revoked.",
      true,
    );
  }

  async function changeUserStatus() {
    if (!selectedUser) return;
    const disabled = !selectedUser.disabledAt;
    await updateUser(
      "PATCH",
      { action: "set-status", disabled },
      disabled ? "User disabled and sessions revoked." : "User enabled.",
      true,
    );
  }

  async function revokeSessions() {
    await updateUser("PATCH", { action: "revoke-sessions" }, "All active sessions revoked.", true);
  }

  async function deleteUser() {
    if (!selectedUser) return;
    if (!window.confirm(t("Permanently delete {email}? Their Auth sessions will also be deleted.", { email: selectedUser.email }))) {
      return;
    }
    await updateUser("DELETE", { confirmed: true }, "User deleted.", true);
  }

  const tabs: { id: AuthTab; label: string; icon: typeof Users }[] = [
    { id: "users", label: t("Users"), icon: Users },
    { id: "configuration", label: t("Configuration"), icon: SlidersHorizontal },
    { id: "api", label: t("API"), icon: Code2 },
  ];

  return (
    <AppShell>
      <div className="p-4 sm:p-7">
        <PageHeader
          title={t("Authentication")}
          description={t("Manage users, access settings, and connect your applications to the SQL-backed Auth API.")}
          actions={
            <button
              onClick={() => {
                void loadDashboard();
                void loadUsers(appliedSearch, page, filter);
              }}
              disabled={loading || usersLoading}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--border-2)] bg-[var(--panel)] px-3 py-2 text-xs font-medium text-[var(--text-2)] hover:text-[var(--fg-strong)] disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading || usersLoading ? "animate-spin" : ""} />
              {t("Refresh")}
            </button>
          }
        />

        {error && <Alert tone="error" onClose={() => setError("")}>{error}</Alert>}
        {notice && <Alert tone="success" onClose={() => setNotice("")}>{notice}</Alert>}
        {isDemo && (
          <Alert tone="warning">
            {t("Demo mode uses sample users stored only in this demo session. Changes here never affect a real database.")}
          </Alert>
        )}

        <div className="mb-5 flex gap-1 overflow-x-auto border-b border-[var(--border)]">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm transition ${
                tab === id
                  ? "border-[var(--accent)] font-medium text-[var(--fg-strong)]"
                  : "border-transparent text-[var(--muted)] hover:text-[var(--text-2)]"
              }`}
            >
              <Icon size={15} />
              {label}
              {id === "users" && <span className="text-[11px] text-[var(--muted)]">{stats.total}</span>}
            </button>
          ))}
        </div>

        {tab === "users" && (
          <div className="space-y-5">
            {!ready && !isDemo && (
              <Alert tone="warning">
                {t("Auth user management is unavailable until the service is configured.")}{" "}
                <button onClick={() => setTab("configuration")} className="font-semibold underline underline-offset-2">
                  {t("Open configuration")}
                </button>
                {usersError && <p className="mt-2 text-xs">{usersError}</p>}
              </Alert>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard label={t("Total users")} value={loading ? "—" : stats.total} detail={t("Registered in this Auth service")} icon={Users} />
              <StatCard label={t("Active users")} value={loading ? "—" : stats.active} detail={t("Accounts that can sign in")} icon={UserCheck} accent="text-emerald-400" />
              <StatCard label={t("Disabled users")} value={loading ? "—" : stats.disabled} detail={t("Sign-in blocked by an administrator")} icon={Ban} accent="text-amber-400" />
            </div>

            <Panel className="overflow-hidden">
              <PanelHeader
                title={t("Users")}
                description={t("Search and manage accounts stored in your PostgreSQL Auth schema.")}
                actions={
                  <button
                    onClick={() => setShowCreate(true)}
                    disabled={!ready && !isDemo}
                    className="inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus size={14} />
                    {t("Add user")}
                  </button>
                }
              />
              <div className="flex flex-col gap-3 border-b border-[var(--border)] p-4 lg:flex-row lg:items-center lg:justify-between">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const query = search.trim();
                    if (query === appliedSearch && page === 1) {
                      void loadUsers(query, 1, filter);
                    } else {
                      setAppliedSearch(query);
                      setPage(1);
                    }
                  }}
                  className="flex w-full max-w-lg gap-2"
                >
                  <div className="relative min-w-0 flex-1">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      className={`${fieldClass} py-2 pl-9 text-xs`}
                      placeholder={t("Search by email or name")}
                      aria-label={t("Search by email or name")}
                    />
                  </div>
                  <button type="submit" className="rounded-md border border-[var(--border-2)] px-3 text-xs text-[var(--text-2)] hover:text-[var(--fg-strong)]">
                    {t("Search")}
                  </button>
                </form>

                <div className="flex items-center gap-1">
                  {(["all", "active", "disabled"] as const).map((value) => (
                    <button
                      key={value}
                      onClick={() => {
                        if (value === filter && page === 1) {
                          void loadUsers(appliedSearch, 1, value);
                        } else {
                          setFilter(value);
                          setPage(1);
                        }
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs capitalize ${
                        filter === value
                          ? "bg-[var(--accent-muted)] text-[var(--accent)]"
                          : "text-[var(--muted)] hover:bg-[var(--bg)] hover:text-[var(--text-2)]"
                      }`}
                    >
                      {t(value)}
                    </button>
                  ))}
                </div>
              </div>

              {usersError ? (
                <EmptyState
                  title={t("Could not load users")}
                  description={usersError}
                  icon={Users}
                  action={
                    <button
                      onClick={() => setTab("configuration")}
                      className="rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] hover:text-[var(--fg-strong)]"
                    >
                      {t("Review configuration")}
                    </button>
                  }
                />
              ) : filteredUsers.length === 0 && !usersLoading ? (
                <EmptyState
                  title={appliedSearch ? t("No matching users") : t("No users yet")}
                  description={appliedSearch ? t("Try another search term or clear the search.") : t("Create a user to begin managing your Auth accounts.")}
                  icon={Users}
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[10px] uppercase tracking-wide text-[var(--muted)]">
                        <th className="px-5 py-3 font-medium">{t("User")}</th>
                        <th className="px-4 py-3 font-medium">{t("Status")}</th>
                        <th className="px-4 py-3 font-medium">{t("Created")}</th>
                        <th className="px-4 py-3 font-medium">{t("Last sign in")}</th>
                        <th className="px-4 py-3 text-right font-medium">{t("Sessions")}</th>
                        <th className="px-5 py-3 text-right font-medium">{t("Manage")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {usersLoading ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-10 text-center text-xs text-[var(--muted)]">
                            {t("Loading Auth users…")}
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((user) => (
                          <tr key={user.id} className="transition hover:bg-[var(--bg)]/60">
                            <td className="px-5 py-3.5">
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent-muted)] text-xs font-semibold text-[var(--accent)]">
                                  {(user.displayName || user.email).slice(0, 1).toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-medium text-[var(--fg-strong)]">{user.displayName}</div>
                                  <div className="truncate text-[11px] text-[var(--muted)]">{user.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <Badge tone={user.disabledAt ? "amber" : "green"}>
                                {user.disabledAt ? t("User is disabled") : t("User is active")}
                              </Badge>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-[var(--text-2)]">{formatDate(user.createdAt, locale, t)}</td>
                            <td className="px-4 py-3.5 text-xs text-[var(--text-2)]">{formatDate(user.lastSignInAt, locale, t)}</td>
                            <td className="px-4 py-3.5 text-right text-xs text-[var(--text-2)]">{user.activeSessions}</td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                onClick={() => setSelectedUser(user)}
                                className="rounded-md border border-[var(--border-2)] px-3 py-1.5 text-xs text-[var(--text-2)] hover:border-[var(--accent)]/50 hover:text-[var(--fg-strong)]"
                              >
                                {t("Manage")}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-5 py-3 text-[11px] text-[var(--muted)]">
                <span>
                  {t("Showing {start}–{end} of {total} matching users", {
                    start: listTotal === 0 ? 0 : (page - 1) * PAGE_SIZE + 1,
                    end: Math.min(page * PAGE_SIZE, listTotal),
                    total: listTotal,
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page <= 1 || usersLoading}
                    className="rounded border border-[var(--border-2)] px-2 py-1 disabled:opacity-40"
                  >
                    {t("Previous")}
                  </button>
                  <span>{t("Page {page} of {pages}", { page, pages: pageCount })}</span>
                  <button
                    onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                    disabled={page >= pageCount || usersLoading}
                    className="rounded border border-[var(--border-2)] px-2 py-1 disabled:opacity-40"
                  >
                    {t("Next")}
                  </button>
                </div>
              </div>
            </Panel>
          </div>
        )}

        {tab === "configuration" && (
          <div className="space-y-5">
            <Panel>
              <PanelHeader
                title={t("Auth service configuration")}
                description={t("The Auth API uses a separate restricted database connection from the dashboard's PostgreSQL administrator login.")}
                actions={
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setAuthGuideOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] hover:text-[var(--fg-strong)]"
                    >
                      <CircleHelp size={14} />
                      {t("Where and how to configure")}
                    </button>
                    <Badge tone={ready ? "green" : "amber"}>{ready ? t("Ready") : t("Setup required")}</Badge>
                  </div>
                }
              />
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                <StatusItem label="AUTH_DATABASE_URL" enabled={Boolean(status?.databaseConfigured)} loading={loading} />
                <StatusItem label={t("AUTH_SECRET (32+ characters)")} enabled={Boolean(status?.secretConfigured)} loading={loading} />
                <StatusItem label={t("Database connection")} enabled={Boolean(status?.databaseConnected)} loading={loading} />
                <StatusItem label={t("SQL schema")} enabled={Boolean(status?.schemaReady)} loading={loading} />
              </div>
              <div className="border-t border-[var(--border)] p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={status?.signupsEnabled ? "green" : "neutral"}>
                    {status?.signupsEnabled ? t("Registration enabled") : t("Registration disabled")}
                  </Badge>
                  {status?.database && <span className="text-xs text-[var(--muted)]">{t("Database: {database}", { database: status.database })}</span>}
                </div>
                <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
                  {t("Set these values on the machine or container that runs the dashboard application. They do not belong in PostgreSQL's postgresql.conf or in browser code.")}
                  {" "}{t("For a local checkout, put them in")} <code>.env.local</code> {t("in the project root, then restart the Next.js server.")}
                  {" "}{t("For Docker or a hosting provider, use that runtime's environment-variable or secret settings instead.")}
                  {" "}{t("Enable public registration only when ready with")}
                  <code> AUTH_ALLOW_SIGNUPS=true</code>. {t("Secrets are never shown in this browser.")}
                </p>
              </div>
            </Panel>

            <Panel>
              <PanelHeader title={t("Setup steps")} description={t("Install the Auth schema, then configure the runtime connection on your server.")} />
              <ol className="grid gap-3 p-5 text-xs leading-5 text-[var(--text-2)] md:grid-cols-2">
                <li className="flex gap-3"><span className="text-[var(--accent)]">1.</span><span>{t("Apply the Auth SQL schema to the selected PostgreSQL database.")}</span></li>
                <li className="flex gap-3"><span className="text-[var(--accent)]">2.</span><span>{t("Create a least-privileged login role and apply the grants snippet.")}</span></li>
                <li className="flex gap-3"><span className="text-[var(--accent)]">3.</span><span>{t("Set AUTH_DATABASE_URL and a random AUTH_SECRET, then restart.")}</span></li>
                <li className="flex gap-3"><span className="text-[var(--accent)]">4.</span><span>{t("Restrict CORS_ORIGIN and only enable public signups when ready.")}</span></li>
              </ol>
            </Panel>

            <div className="grid gap-5 xl:grid-cols-2">
              <Panel>
                <PanelHeader
                  title={t("Auth SQL schema")}
                  description={t('Idempotent setup SQL for the connected "{database}" database.', { database })}
                  actions={
                    <button onClick={() => void copyText(t("Auth schema SQL"), IDENTITY_SCHEMA_SQL)} className="inline-flex items-center gap-2 rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] hover:text-[var(--fg-strong)]">
                      {copied === t("Auth schema SQL") ? <Check size={14} /> : <Clipboard size={14} />}
                      {t("Copy SQL")}
                    </button>
                  }
                />
                <pre className="max-h-[380px] overflow-auto whitespace-pre-wrap break-words bg-[var(--bg)] p-4 text-[11px] leading-5 text-[var(--text-2)]"><code>{IDENTITY_SCHEMA_SQL}</code></pre>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] p-4">
                  <span className="text-[11px] text-[var(--muted)]">{t("Creates users, roles, sessions and rate-limit tables in")} <code>pgm_auth</code>.</span>
                  <button onClick={() => void applySql()} disabled={applying || isDemo} className="inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-contrast)] disabled:cursor-not-allowed disabled:opacity-50">
                    <Play size={14} />
                    {applying ? t("Applying SQL…") : t("Apply SQL")}
                  </button>
                </div>
              </Panel>

              <Panel>
                <PanelHeader
                  title={t("Runtime database grants")}
                  description={t("Run this after creating a restricted login role for AUTH_DATABASE_URL.")}
                  actions={
                    <button onClick={() => void copyText(t("Runtime grants SQL"), IDENTITY_RUNTIME_GRANTS_SQL)} className="inline-flex items-center gap-2 rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] hover:text-[var(--fg-strong)]">
                      {copied === t("Runtime grants SQL") ? <Check size={14} /> : <Clipboard size={14} />}
                      {t("Copy grants")}
                    </button>
                  }
                />
                <pre className="max-h-[380px] overflow-auto whitespace-pre-wrap break-words bg-[var(--bg)] p-4 text-[11px] leading-5 text-[var(--text-2)]"><code>{IDENTITY_RUNTIME_GRANTS_SQL}</code></pre>
                <div className="border-t border-[var(--border)] p-4 text-xs leading-5 text-[var(--muted)]">
                  {t("Replace")} <code>pgm_auth_api</code> {t("with your actual role. Do not connect this service using a PostgreSQL superuser.")}
                </div>
              </Panel>
            </div>
          </div>
        )}

        {tab === "api" && (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
            <Panel>
              <PanelHeader
                title={t("Connect an application")}
                description={t("Use the REST endpoints from a web, mobile, or server application.")}
                actions={
                  <button onClick={() => void copyText(t("Integration example"), sample)} className="inline-flex items-center gap-2 rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] hover:text-[var(--fg-strong)]">
                    {copied === t("Integration example") ? <Check size={14} /> : <Clipboard size={14} />}
                    {t("Copy example")}
                  </button>
                }
              />
              <div className="flex items-center gap-2 border-b border-[var(--border)] px-5 py-3 text-xs text-[var(--muted)]">
                <Code2 size={14} />
                <span className="break-all font-mono">{baseUrl || "https://your-server.example.com/api/identity"}</span>
              </div>
              <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap break-words bg-[var(--bg)] p-4 text-[11px] leading-5 text-[var(--text-2)]"><code>{sample}</code></pre>
              <div className="border-t border-[var(--border)] p-4 text-xs leading-5 text-[var(--muted)]">
                {t("For browser apps, store bearer tokens behind your own server in an HTTP-only, Secure cookie—not in")} <code>localStorage</code>.
              </div>
            </Panel>

            <div className="space-y-5">
              <Panel>
                <PanelHeader title={t("Available endpoints")} description={t("This API is separate from the dashboard administrator session.")} />
                <div className="divide-y divide-[var(--border)]">
                  <EndpointRow method="POST" path="/register" detail={t("Create an account. Disabled until AUTH_ALLOW_SIGNUPS=true.")} />
                  <EndpointRow method="POST" path="/login" detail={t("Verify an email and password; return a 12-hour bearer token.")} />
                  <EndpointRow method="GET" path="/me" detail={t("Validate a token and return the user profile and roles.")} />
                  <EndpointRow method="POST" path="/logout" detail={t("Revoke the current bearer token.")} />
                </div>
                <Link href="/api-docs" className="flex items-center gap-2 border-t border-[var(--border)] px-5 py-3 text-xs text-[var(--accent)] hover:underline">
                  <ExternalLink size={13} />
                  {t("API documentation")}
                </Link>
              </Panel>

              <Panel>
                <PanelHeader title={t("Provider capabilities")} description={t("Only supported features are presented as active.")} />
                <div className="space-y-4 p-5">
                  <FeatureRow icon={KeyRound} title={t("Email and password")} detail={t("Available with this SQL-backed Auth API.")} enabled />
                  <FeatureRow icon={Mail} title={t("Password reset email")} detail={t("Not implemented; SMTP delivery needs separate setup.")} />
                  <FeatureRow icon={ShieldCheck} title={t("OIDC providers")} detail={t("Not implemented; external identity providers are not connected.")} />
                </div>
              </Panel>

              <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 text-xs leading-5 text-[var(--muted)]">
                <LockKeyhole size={16} className="mt-0.5 shrink-0 text-amber-400" />
                <p>{t("Use HTTPS, a strong AUTH_SECRET, a restricted database role, and a specific CORS_ORIGIN before exposing this API to other networks.")}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {showCreate && (
        <Modal
          title={t("Add Auth user")}
          description={t("Create an account directly. The user will not receive an email.")}
          onClose={() => setShowCreate(false)}
          footer={
            <>
              <button onClick={() => setShowCreate(false)} className="rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)]">{t("Cancel")}</button>
              <button form="create-auth-user" type="submit" disabled={actionBusy} className="rounded-md bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-50">
                {actionBusy ? t("Creating…") : t("Create user")}
              </button>
            </>
          }
        >
          <form id="create-auth-user" onSubmit={(event) => void createUser(event)} className="space-y-4">
            <label className="block space-y-1.5 text-xs text-[var(--text-2)]">
              {t("Email")}
              <input required type="email" maxLength={254} autoComplete="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} className={fieldClass} />
            </label>
            <label className="block space-y-1.5 text-xs text-[var(--text-2)]">
              {t("Display name")}
              <input required maxLength={100} value={newDisplayName} onChange={(event) => setNewDisplayName(event.target.value)} className={fieldClass} />
            </label>
            <label className="block space-y-1.5 text-xs text-[var(--text-2)]">
              {t("Initial password")}
              <input required type="password" minLength={12} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={fieldClass} />
              <span className="block text-[11px] text-[var(--muted)]">{t("At least 12 characters. Share it through a secure channel.")}</span>
            </label>
          </form>
        </Modal>
      )}

      {authGuideOpen && (
        <Modal
          title={t("Configure the Auth API")}
          description={t("Set these values where the PostgreSQL Manager Next.js process runs, not on the user's device.")}
          onClose={() => setAuthGuideOpen(false)}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-5 text-xs leading-5 text-[var(--text-2)]">
            <section>
              <h3 className="mb-2 font-semibold">{t("1. Prepare a separate Auth database role")}</h3>
              <p>{t("Apply the Auth schema using the connected administrator session, create a login role with a strong unique password, then apply the Runtime database grants shown on this page. Do not use the postgres superuser for AUTH_DATABASE_URL.")}</p>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px]">{`CREATE ROLE pgm_auth_api LOGIN PASSWORD 'replace-with-a-unique-secret';`}</pre>
            </section>
            <section>
              <h3 className="mb-2 font-semibold">{t("2. Add environment variables to the application runtime")}</h3>
              <p>{t("For local development, create .env.local beside package.json in the project root. If the app runs in Docker, configure these variables for the app container; localhost inside that container is not the PostgreSQL container.")}</p>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px]">{`AUTH_DATABASE_URL=postgresql://pgm_auth_api:<URL-encoded-password>@<database-host>:5432/postgres
AUTH_SECRET=<random-secret-of-at-least-32-characters>
AUTH_ALLOW_SIGNUPS=false
CORS_ORIGIN=https://your-frontend.example.com`}</pre>
              <p className="mt-2">{t("On a shared Docker network, use the PostgreSQL service/container DNS name as database-host. Generate a secret with Node.js:")} <code className="break-all">node -e &quot;console.log(require(&apos;node:crypto&apos;).randomBytes(48).toString(&apos;base64url&apos;))&quot;</code></p>
            </section>
            <section>
              <h3 className="mb-2 font-semibold">{t("3. Restart and verify")}</h3>
              <p>{t("Save .env.local and restart or redeploy the dashboard process; environment changes are not picked up by a running server. Return here and refresh: database configured, secret configured, database connection and SQL schema should all show Ready.")}</p>
              <p className="mt-2">{t("Keep AUTH_ALLOW_SIGNUPS=false until public registration is intended. Set CORS_ORIGIN to the exact HTTPS browser-app origin; CORS is not an authentication mechanism.")}</p>
            </section>
            <p className="rounded-md border border-amber-500/20 bg-amber-500/5 p-3 text-[var(--muted)]">
              {t("Never commit .env.local, real database URLs or secret values. If credentials are exposed, rotate them immediately.")}
            </p>
          </div>
        </Modal>
      )}

      {selectedUser && (
        <Modal
          title={t("Manage user")}
          description={selectedUser.email}
          onClose={() => setSelectedUser(null)}
          maxWidth="max-w-xl"
        >
          <div className="space-y-5">
            <div className="grid gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 sm:grid-cols-2">
              <DetailItem label={t("User ID")} value={selectedUser.id} />
              <DetailItem label={t("Status")} value={selectedUser.disabledAt ? t("User is disabled") : t("User is active")} />
              <DetailItem label={t("Created")} value={formatDate(selectedUser.createdAt, locale, t)} />
              <DetailItem label={t("Last sign in")} value={formatDate(selectedUser.lastSignInAt, locale, t)} />
              <DetailItem label={t("Active sessions")} value={String(selectedUser.activeSessions)} />
              <DetailItem label={t("Roles")} value={selectedUser.roles.join(", ") || t("None")} />
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-[var(--text-2)]">{t("Profile")}</h3>
              <div className="flex gap-2">
                <input aria-label={t("Display name")} value={detailName} maxLength={100} onChange={(event) => setDetailName(event.target.value)} className={fieldClass} />
                <button onClick={() => void saveProfile()} disabled={actionBusy || !detailName.trim()} className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[var(--border-2)] px-3 text-xs text-[var(--text-2)] disabled:opacity-50">
                  <Pencil size={13} /> {t("Save")}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-[var(--text-2)]">{t("Set a new password")}</h3>
              <div className="flex gap-2">
                <input aria-label={t("New password")} type="password" minLength={12} autoComplete="new-password" placeholder={t("At least 12 characters")} value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} className={fieldClass} />
                <button onClick={() => void savePassword()} disabled={actionBusy || resetPassword.length < 12} className="shrink-0 rounded-md border border-[var(--border-2)] px-3 text-xs text-[var(--text-2)] disabled:opacity-50">
                  {t("Reset password")}
                </button>
              </div>
              <p className="text-[11px] text-[var(--muted)]">{t("Changing the password revokes all current sessions.")}</p>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-4">
              <button onClick={() => void changeUserStatus()} disabled={actionBusy} className="inline-flex items-center gap-2 rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] hover:text-[var(--fg-strong)] disabled:opacity-50">
                {selectedUser.disabledAt ? <UserCheck size={14} /> : <Ban size={14} />}
                {selectedUser.disabledAt ? t("Enable user") : t("Disable user")}
              </button>
              <button onClick={() => void revokeSessions()} disabled={actionBusy || selectedUser.activeSessions === 0} className="rounded-md border border-[var(--border-2)] px-3 py-2 text-xs text-[var(--text-2)] disabled:opacity-50">
                {t("Revoke sessions")}
              </button>
              <button onClick={() => void deleteUser()} disabled={actionBusy} className="ml-auto inline-flex items-center gap-2 rounded-md border border-red-500/30 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50">
                <Trash2 size={14} />
                {t("Delete user")}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}

function StatusItem({ label, enabled, loading }: { label: string; enabled: boolean; loading: boolean }) {
  const { t } = useI18n();

  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5">
      <span className="text-xs text-[var(--text-2)]">{label}</span>
      <Badge tone={loading ? "neutral" : enabled ? "green" : "amber"}>
        {loading ? t("Checking") : enabled ? t("Ready") : t("Missing")}
      </Badge>
    </div>
  );
}

function EndpointRow({ method, path, detail }: { method: string; path: string; detail: string }) {
  return (
    <div className="flex gap-3 px-5 py-3">
      <span className="mt-0.5 min-w-12 rounded bg-[var(--accent-muted)] px-1.5 py-1 text-center font-mono text-[10px] font-semibold text-[var(--accent)]">{method}</span>
      <div className="min-w-0">
        <code className="text-xs text-[var(--fg-strong)]">{path}</code>
        <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">{detail}</p>
      </div>
    </div>
  );
}

function FeatureRow({
  icon: Icon,
  title,
  detail,
  enabled = false,
}: {
  icon: typeof Mail;
  title: string;
  detail: string;
  enabled?: boolean;
}) {
  const { t } = useI18n();

  return (
    <div className="flex items-start gap-3">
      <Icon size={16} className="mt-0.5 shrink-0 text-[var(--muted)]" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-2)]">
          {title}
          <Badge tone={enabled ? "green" : "neutral"}>{enabled ? t("Available") : t("Not configured")}</Badge>
        </div>
        <p className="mt-1 text-[11px] text-[var(--muted)]">{detail}</p>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[10px] uppercase tracking-wide text-[var(--muted)]">{label}</div>
      <div className="mt-1 break-words text-xs text-[var(--text-2)]">{value}</div>
    </div>
  );
}
