"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  BookOpen,
  ChevronRight,
  CircleHelp,
  Database,
  FileClock,
  FlaskConical,
  GitBranch,
  HardDrive,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Network,
  Settings,
  ShieldCheck,
  Sun,
  Table2,
  Terminal,
  Users,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

type NavigationItem = {
  name: string;
  icon: typeof LayoutDashboard;
  href: string;
  exact?: boolean;
};

const navigation: { title: string; items: NavigationItem[] }[] = [
  {
    title: "OVERVIEW",
    items: [
      { name: "Dashboard", icon: LayoutDashboard, href: "/", exact: true },
      { name: "Databases", icon: Database, href: "/databases" },
      { name: "Table Editor", icon: Table2, href: "/table-editor" },
      { name: "SQL Editor", icon: Terminal, href: "/sql-editor" },
    ],
  },
  {
    title: "DEVELOPMENT",
    items: [
      { name: "API", icon: Network, href: "/api-docs" },
      { name: "Authentication", icon: KeyRound, href: "/authentication" },
      { name: "Users & Roles", icon: Users, href: "/users" },
      { name: "Security", icon: ShieldCheck, href: "/security" },
    ],
  },
  {
    title: "TOOLS",
    items: [
      { name: "Setup guide", icon: BookOpen, href: "/setup-guide" },
      { name: "Backups", icon: HardDrive, href: "/backups" },
      { name: "Logs", icon: FileClock, href: "/logs" },
      { name: "Settings", icon: Settings, href: "/settings" },
    ],
  },
];

const allItems = navigation.flatMap((group) => group.items);

type SessionInfo = {
  session?: {
    host: string;
    port: number;
    database: string;
    user: string;
    mode?: "demo";
  };
  role?: { name: string; superuser: boolean } | null;
  server?: { version: string } | null;
};

type HealthIssue = {
  id: string;
  severity: "error" | "warning";
  title: string;
  detail: string;
  href: string;
};

type HealthResponse = {
  success: boolean;
  healthy: boolean;
  issues: HealthIssue[];
  checkedAt?: string;
};

type SecurityCheckStatus = {
  id: string;
  passed: boolean;
};

type SecurityResponse = {
  success: boolean;
  securityChecks?: SecurityCheckStatus[];
};

const GITHUB_URL = "https://github.com/Mihael-Koic/PostgreSQL-Dashboard";

function isActive(pathname: string, item: NavigationItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function requestHealth(): Promise<HealthResponse> {
  return fetch("/api/health", { cache: "no-store" })
    .then(async (response) => {
      const result = (await response.json()) as HealthResponse;
      if (Array.isArray(result.issues)) return result;
      return fallbackHealth("The health endpoint returned an unexpected response.");
    })
    .catch(() => fallbackHealth("The dashboard could not reach its own health endpoint."));
}

function fallbackHealth(detail: string): HealthResponse {
  return {
    success: false,
    healthy: false,
    issues: [{ id: "unknown", severity: "error", title: "Health check failed", detail, href: "/logs" }],
  };
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { locale, setLocale, t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [securityChecks, setSecurityChecks] = useState<SecurityCheckStatus[] | null>(null);
  const [securityCheckFailed, setSecurityCheckFailed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((result) => {
        if (active && result.success) setSession(result);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session?.session) return;
    if (session.session.mode === "demo") {
      setSecurityChecks([]);
      setSecurityCheckFailed(false);
      return;
    }

    let active = true;
    const load = async () => {
      try {
        const response = await fetch("/api/security", { cache: "no-store" });
        const result = (await response.json()) as SecurityResponse;
        if (!response.ok || !result.success || !Array.isArray(result.securityChecks)) {
          throw new Error("Security checks are unavailable.");
        }
        if (active) {
          setSecurityChecks(result.securityChecks);
          setSecurityCheckFailed(false);
        }
      } catch {
        if (active) {
          setSecurityChecks(null);
          setSecurityCheckFailed(true);
        }
      }
    };

    void load();
    window.addEventListener("pgm:security-checks-updated", load);
    const interval = window.setInterval(load, 60_000);
    return () => {
      active = false;
      window.removeEventListener("pgm:security-checks-updated", load);
      window.clearInterval(interval);
    };
  }, [session?.session]);

  useEffect(() => {
    let active = true;
    const load = () => {
      requestHealth().then((result) => {
        if (active) setHealth(result);
      });
    };
    load();
    const interval = window.setInterval(load, 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return;
    function onClick(event: MouseEvent) {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setNotificationsOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [notificationsOpen]);

  const user = session?.session?.user ?? "postgres";
  const database = session?.session?.database ?? "postgres";
  const host = session?.session?.host ?? "localhost";
  const initials = user.slice(0, 2).toUpperCase();
  const issues = health?.issues ?? [];
  const hasIssues = issues.length > 0;
  const pendingSecurityChecks =
    securityChecks?.filter((check) => !check.passed).length ?? 0;
  const securityNeedsAttention =
    session?.session?.mode !== "demo" &&
    (securityCheckFailed || pendingSecurityChecks > 0);
  const current = allItems.find((item) => isActive(pathname, item)) ?? allItems.find((item) => item.href === "/");

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh bg-[var(--bg)] text-[var(--fg)]">
      {sidebarOpen && (
        <button
          aria-label={t("Close sidebar")}
          className="fixed inset-0 z-30 bg-[var(--overlay)] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed left-0 top-0 z-40 flex h-dvh w-[260px] max-w-[85vw] shrink-0 flex-col border-r border-[var(--border)] bg-[var(--sidebar)] transition-transform lg:sticky lg:max-w-none lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[68px] items-center justify-between border-b border-[var(--border)] px-5">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)]">
              <Database size={19} className="text-[var(--accent-contrast)]" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-[var(--fg-strong)]">PostgreSQL</span>
              <span className="block text-xs text-[var(--muted)]">Manager</span>
            </span>
          </Link>
          <button onClick={() => setSidebarOpen(false)} aria-label={t("Close navigation")} className="text-[var(--muted)] lg:hidden">
            <X size={19} />
          </button>
        </div>

        <div className="mx-3 mb-5 mt-4 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-xs font-bold text-[var(--accent)]">
              {database.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block max-w-[130px] truncate text-xs font-medium text-[var(--fg-strong)]">{database}</span>
              <span className="block max-w-[130px] truncate text-[11px] text-[var(--muted)]">
                {host}:{session?.session?.port ?? 5432}
              </span>
            </span>
          </div>
          <span
            className={`h-2 w-2 rounded-full ${
              session?.session?.mode === "demo"
                ? "bg-amber-500"
                : "bg-[var(--accent)]"
            }`}
          />
        </div>

        <nav className="flex-1 overflow-y-auto px-3">
          {navigation.map((group) => (
            <div key={group.title} className="mb-6">
              <div className="mb-2 px-3 text-[10px] font-semibold tracking-[1.4px] text-[var(--muted)]">{t(group.title)}</div>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const selected = isActive(pathname, item);
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition ${
                        selected
                          ? "bg-[var(--accent-muted)] text-[var(--accent)]"
                          : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--fg-strong)]"
                      }`}
                    >
                      <Icon size={16} />
                      <span>{t(item.name)}</span>
                      {selected && <ChevronRight size={14} className="ml-auto" />}
                      {item.href === "/logs" && hasIssues && (
                        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-[10px] font-semibold text-[var(--accent-contrast)]">
                          {issues.length}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[var(--border)] p-3">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--fg-strong)]"
          >
            <CircleHelp size={17} />
            <span>{t("Help & Support")}</span>
            <GitBranch size={14} className="ml-auto opacity-70" />
          </a>
          <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--panel)] p-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent-muted)] text-xs font-semibold uppercase text-[var(--accent)]">
              {initials}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-medium text-[var(--fg-strong)]">{user}</span>
              <span className="block truncate text-[10px] text-[var(--muted)]">
                {session?.role?.superuser ? t("Administrator") : t("Database user")}
              </span>
            </span>
            <button onClick={logout} title={t("Log out")} aria-label={t("Log out")} className="ml-auto text-[var(--muted)] hover:text-[var(--accent)]">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[68px] shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg)] px-3 sm:px-7">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button onClick={() => setSidebarOpen(true)} aria-label={t("Open navigation")} className="text-[var(--muted)] lg:hidden">
              <Menu size={21} />
            </button>
            <span className="hidden max-w-[150px] truncate text-sm text-[var(--muted)] sm:block">{database}</span>
            <ChevronRight size={14} className="hidden text-[var(--muted)] sm:block" />
            <span className="max-w-[42vw] truncate text-xs font-medium text-[var(--fg-strong)] sm:max-w-none sm:text-sm">{t(current?.name ?? "Dashboard")}</span>
            {session?.session?.mode === "demo" && (
              <span className="flex shrink-0 items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-1 text-[10px] font-medium text-amber-500">
                <FlaskConical size={12} />
                {t("Demo sandbox")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3">
            <span className="hidden items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--muted)] lg:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
              {session?.session?.mode === "demo"
                ? t("Sample data")
                : hasIssues
                  ? t("Database issues")
                  : t("Connected")}
            </span>

            <button
              onClick={() => setLocale(locale === "en" ? "hr" : "en")}
              title={t("Language")}
              aria-label={t("Language")}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--panel)] px-2.5 text-[11px] font-semibold text-[var(--muted)] hover:text-[var(--accent)]"
            >
              <Languages size={14} />
              {locale.toUpperCase()}
            </button>

            <button
              onClick={toggleTheme}
              title={t(theme === "dark" ? "Light mode" : "Dark mode")}
              aria-label={t("Toggle theme")}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--accent)]"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {hasIssues && (
              <div className="relative" ref={notificationRef}>
                <button
                  onClick={() => setNotificationsOpen((open) => !open)}
                  aria-label={t("Notifications")}
                  title={t("Notifications")}
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--panel)] text-[var(--muted)] hover:text-[var(--accent)]"
                >
                  <Bell size={16} />
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-bold text-[var(--accent-contrast)]">
                    {issues.length}
                  </span>
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-11 z-50 w-[min(330px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--panel)] shadow-2xl">
                    <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                      <div>
                        <div className="text-xs font-semibold text-[var(--fg-strong)]">{t("Notifications")}</div>
                        <div className="text-[10px] text-[var(--muted)]">{t("Database issues")}</div>
                      </div>
                      <button onClick={() => setNotificationsOpen(false)} className="text-[var(--muted)] hover:text-[var(--accent)]" aria-label={t("Close")}>
                        <X size={15} />
                      </button>
                    </div>
                    <div className="max-h-[320px] overflow-y-auto">
                      {issues.map((issue) => (
                        <Link
                          key={issue.id}
                          href={issue.href}
                          onClick={() => setNotificationsOpen(false)}
                          className="flex gap-3 border-b border-[var(--border)] px-4 py-3 transition last:border-0 hover:bg-[var(--hover)]"
                        >
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--accent-muted)] text-[var(--accent)]">
                            <AlertTriangle size={14} />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[11px] font-medium text-[var(--fg-strong)]">{t(issue.title)}</span>
                            <span className="mt-0.5 block text-[10px] leading-relaxed text-[var(--muted)]">{t(issue.detail)}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                    <Link
                      href="/logs"
                      onClick={() => setNotificationsOpen(false)}
                      className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--hover)]"
                    >
                      {t("View logs")}
                      <ChevronRight size={14} />
                    </Link>
                  </div>
                )}
              </div>
            )}

          </div>
        </header>

        <div className="min-w-0 flex-1">
          {securityNeedsAttention && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs text-amber-300 sm:px-7"
            >
              <span className="flex min-w-0 items-start gap-2">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>
                  <strong className="font-semibold">{t("Database security needs attention")}</strong>
                  <span className="ml-1.5">
                    {securityCheckFailed
                      ? t("Security checks could not be verified.")
                      : t("{count} security checks need attention.", { count: pendingSecurityChecks })}
                  </span>
                </span>
              </span>
              <Link
                href="/security"
                className="inline-flex shrink-0 items-center gap-1 font-semibold underline underline-offset-2"
              >
                <CircleHelp size={14} />
                {t("Review security steps")}
              </Link>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
