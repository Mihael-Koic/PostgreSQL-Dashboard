
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Bell,
  ChevronRight,
  CircleHelp,
  Clock,
  Code2,
  Database,
  HardDrive,
  LayoutDashboard,
  Menu,
  Network,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Table2,
  Terminal,
  Users,
  X,
  Zap,
} from "lucide-react";

type DashboardData = {
  success: boolean;
  metrics: {
    databases: number;
    storageBytes: string | number;
    tables: number;
    connections: number;
    activeConnections: number;
    idleConnections: number;
  };
  server: {
    database: string;
    version: string;
    maxConnections: number;
    startedAt: string;
    uptimeSeconds: number;
  };
  largestTables: {
    schema: string;
    name: string;
    size_bytes: string | number;
    size: string;
  }[];
};

const navigation = [
  {
    title: "OVERVIEW",
    items: [
      { name: "Dashboard", icon: LayoutDashboard, href: "/" },
      { name: "Databases", icon: Database, href: "/databases" },
      { name: "Table Editor", icon: Table2, href: "/table-editor" },
      { name: "SQL Editor", icon: Terminal, href: "/sql-editor" },
    ],
  },
  {
    title: "DEVELOPMENT",
    items: [
      { name: "API", icon: Network, href: "/api-docs" },
      { name: "Users & Roles", icon: Users, href: "/users" },
      { name: "Security", icon: ShieldCheck, href: "/security" },
    ],
  },
  {
    title: "TOOLS",
    items: [
      { name: "Backups", icon: HardDrive, href: "/backups" },
      { name: "Settings", icon: Settings, href: "/settings" },
    ],
  },
];

function formatBytes(bytes: number | string) {
  const value = Number(bytes);

  if (!Number.isFinite(value) || value <= 0) return "0 B";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MB`;

  return `${(value / 1024 ** 3).toFixed(2)} GB`;
}

function formatUptime(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  return `${days}d ${hours}h ${minutes}m`;
}

export default function HomePage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const loadDashboard = useCallback(async (manual = false) => {
    if (manual) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const response = await fetch("/api/dashboard", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Dashboard data could not be loaded.");
      }

      setData(result);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not connect to PostgreSQL."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();

    const interval = setInterval(() => {
      loadDashboard(true);
    }, 30000);

    return () => clearInterval(interval);
  }, [loadDashboard]);

  const connected = Boolean(data && !error);

  const connectionPercentage = data
    ? Math.min(
        100,
        (data.metrics.connections / data.server.maxConnections) * 100
      )
    : 0;

  return (
    <div className="flex min-h-screen bg-[#111318] text-[#e5e7eb]">
      {sidebarOpen && (
        <button
          aria-label="Close sidebar"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen w-[255px] shrink-0 flex-col border-r border-[#292d35] bg-[#17191f] transition-transform lg:sticky lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[68px] items-center justify-between border-b border-[#292d35] px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3ecf8e]">
              <Database size={19} className="text-[#10251c]" />
            </div>

            <div>
              <div className="text-sm font-semibold">PostgreSQL</div>
              <div className="text-xs text-[#818895]">Manager</div>
            </div>
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="text-[#9299a5] lg:hidden"
          >
            <X size={19} />
          </button>
        </div>

        <div className="mx-3 mb-5 mt-4 flex items-center justify-between rounded-lg border border-[#30343d] bg-[#20232b] px-3 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#34445b] text-xs font-bold">
              P
            </div>

            <div>
              <div className="text-xs font-medium">My PostgreSQL</div>
              <div className="text-[11px] text-[#858d9a]">Main server</div>
            </div>
          </div>

          <div
            className={`h-2 w-2 rounded-full ${
              connected ? "bg-[#3ecf8e]" : "bg-red-500"
            }`}
          />
        </div>

        <nav className="flex-1 overflow-y-auto px-3">
          {navigation.map((group) => (
            <div key={group.title} className="mb-6">
              <div className="mb-2 px-3 text-[10px] font-semibold tracking-[1.4px] text-[#707784]">
                {group.title}
              </div>

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const selected = item.name === "Dashboard";

                  return (
                    <a
                      key={item.name}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] transition ${
                        selected
                          ? "bg-[#283b32] text-[#55d99b]"
                          : "text-[#a0a6b1] hover:bg-[#242831] hover:text-white"
                      }`}
                    >
                      <Icon size={16} />
                      <span>{item.name}</span>

                      {selected && (
                        <ChevronRight size={14} className="ml-auto" />
                      )}
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#292d35] p-3">
          <button className="flex w-full items-center gap-3 px-3 py-2 text-sm text-[#9ba2ad] hover:text-white">
            <CircleHelp size={17} />
            Help & Support
          </button>

          <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-[#30343d] bg-[#20232b] p-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#394354] text-xs font-semibold">
              MK
            </div>

            <div>
              <div className="text-xs font-medium">Administrator</div>
              <div className="text-[10px] text-[#818895]">
                Local workspace
              </div>
            </div>

            <Settings size={15} className="ml-auto text-[#818895]" />
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main className="min-w-0 flex-1">
        <header className="flex h-[68px] items-center justify-between border-b border-[#292d35] px-4 sm:px-7">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-[#9ba2ad] lg:hidden"
            >
              <Menu size={21} />
            </button>

            <span className="hidden text-sm text-[#858d9a] sm:block">
              My PostgreSQL
            </span>

            <ChevronRight
              size={14}
              className="hidden text-[#555d69] sm:block"
            />

            <span className="text-sm font-medium">Dashboard</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 rounded-md border border-[#30343d] bg-[#20232b] px-3 py-2 text-xs text-[#858d9a] sm:flex">
              <Search size={14} />
              PostgreSQL Manager
            </div>

            <button className="text-[#9299a5] hover:text-white">
              <Bell size={18} />
            </button>

            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#394354] text-[10px] font-semibold">
              MK
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
          {/* PAGE TITLE */}
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Dashboard
              </h1>
              <p className="mt-1 text-sm text-[#858d9a]">
                Overview of your PostgreSQL server and databases.
              </p>
            </div>

            <button
              onClick={() => loadDashboard(true)}
              disabled={loading || refreshing}
              className="flex items-center justify-center gap-2 rounded-md bg-[#3ecf8e] px-4 py-2.5 text-xs font-semibold text-[#10251c] transition hover:bg-[#35b87d] disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {/* CONNECTION STATUS */}
          <div className="mb-6 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                loading
                  ? "bg-yellow-400"
                  : error
                    ? "bg-red-500"
                    : "bg-[#3ecf8e]"
              }`}
            />

            <span
              className={
                loading
                  ? "text-yellow-400"
                  : error
                    ? "text-red-400"
                    : "text-[#3ecf8e]"
              }
            >
              {loading
                ? "Checking connection"
                : error
                  ? "Connection error"
                  : "PostgreSQL connected"}
            </span>

            <span className="text-[#606875]">•</span>
            <span className="text-[#858d9a]">Local development</span>

            {data && (
              <>
                <span className="text-[#606875]">•</span>
                <span className="text-[#858d9a]">
                  Database: {data.server.database}
                </span>
              </>
            )}
          </div>

          {error && (
            <div className="mb-6 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
              <div className="font-medium">Dashboard error</div>
              <p className="mt-1">{error}</p>
              <button
                onClick={() => loadDashboard(true)}
                className="mt-3 underline"
              >
                Try again
              </button>
            </div>
          )}

          {/* STATISTICS */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Databases",
                value: data ? data.metrics.databases.toString() : loading ? "..." : "—",
                detail: "Registered databases",
                icon: Database,
              },
              {
                label: "Tables",
                value: data ? data.metrics.tables.toString() : loading ? "..." : "—",
                detail: "In selected database",
                icon: Table2,
              },
              {
                label: "Connections",
                value: data ? data.metrics.connections.toString() : loading ? "..." : "—",
                detail: data
                  ? `${data.metrics.activeConnections} active connections`
                  : "Current database",
                icon: Activity,
              },
              {
                label: "Storage",
                value: data
                  ? formatBytes(data.metrics.storageBytes)
                  : loading
                    ? "..."
                    : "—",
                detail: "Total database storage",
                icon: HardDrive,
              },
            ].map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.label}
                  className="rounded-lg border border-[#2b3039] bg-[#191c23] p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#9299a5]">
                      {card.label}
                    </span>
                    <Icon size={17} className="text-[#7f8998]" />
                  </div>

                  <div className="mt-5 text-3xl font-semibold tracking-tight">
                    {card.value}
                  </div>

                  <div className="mt-2 text-[11px] text-[#737c89]">
                    {card.detail}
                  </div>
                </div>
              );
            })}
          </div>

          {/* SERVER + CONNECTIONS */}
          <div className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
            <section className="rounded-lg border border-[#2b3039] bg-[#191c23] xl:col-span-2">
              <div className="flex items-center justify-between border-b border-[#2b3039] px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold">Server status</h2>
                  <p className="mt-1 text-xs text-[#858d9a]">
                    PostgreSQL instance information
                  </p>
                </div>

                <span className="rounded border border-[#343a45] px-2 py-1 text-[10px] text-[#9299a5]">
                  LOCAL
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-2">
                {[
                  ["Server", "postgres-db"],
                  ["Port", "5432"],
                  ["Engine", "PostgreSQL"],
                  ["Version", data?.server.version || "—"],
                  ["Database", data?.server.database || "—"],
                  [
                    "Uptime",
                    data ? formatUptime(data.server.uptimeSeconds) : "—",
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="mb-1.5 text-[11px] text-[#858d9a]">
                      {label}
                    </div>
                    <div className="break-all text-sm font-medium">
                      {loading ? "Loading..." : value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mx-5 mb-5 flex items-start gap-2.5 rounded-md border border-[#343a45] bg-[#242831] p-3">
                <Activity
                  size={16}
                  className={`mt-0.5 ${
                    connected ? "text-[#3ecf8e]" : "text-red-400"
                  }`}
                />

                <div>
                  <div className="text-xs font-medium">
                    {loading
                      ? "Connecting to PostgreSQL..."
                      : error
                        ? "PostgreSQL connection failed"
                        : "PostgreSQL connection established"}
                  </div>

                  <p className="mt-1 text-[11px] text-[#9299a5]">
                    {error ||
                      (data
                        ? `Connected to ${data.server.database}. Server information loaded successfully.`
                        : "Waiting for server information.")}
                  </p>
                </div>
              </div>
            </section>

            {/* CONNECTION POOL */}
            <section className="rounded-lg border border-[#2b3039] bg-[#191c23]">
              <div className="border-b border-[#2b3039] px-5 py-4">
                <h2 className="text-sm font-semibold">Connections</h2>
                <p className="mt-1 text-xs text-[#858d9a]">
                  Current database activity
                </p>
              </div>

              <div className="p-5">
                <div className="mb-2 flex items-end justify-between">
                  <span className="text-3xl font-semibold">
                    {data?.metrics.connections ?? "—"}
                  </span>
                  <span className="text-xs text-[#858d9a]">
                    / {data?.server.maxConnections ?? "—"} max
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-[#30343d]">
                  <div
                    className="h-full rounded-full bg-[#3ecf8e] transition-all"
                    style={{ width: `${connectionPercentage}%` }}
                  />
                </div>

                <div className="mt-5 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9299a5]">Active</span>
                    <span className="font-medium text-[#3ecf8e]">
                      {data?.metrics.activeConnections ?? "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9299a5]">Idle</span>
                    <span className="font-medium">
                      {data?.metrics.idleConnections ?? "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#9299a5]">Usage</span>
                    <span className="font-medium">
                      {data
                        ? `${connectionPercentage.toFixed(1)}%`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* LARGEST TABLES */}
          <section className="mb-6 rounded-lg border border-[#2b3039] bg-[#191c23]">
            <div className="flex items-center justify-between border-b border-[#2b3039] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">Largest tables</h2>
                <p className="mt-1 text-xs text-[#858d9a]">
                  Tables using the most storage in the current database
                </p>
              </div>

              <a
                href="/table-editor"
                className="flex items-center gap-1 text-xs text-[#3ecf8e] hover:underline"
              >
                Table Editor
                <ArrowUpRight size={14} />
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/[0.025] text-xs text-[#858d9a]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Table</th>
                    <th className="px-5 py-3 font-medium">Schema</th>
                    <th className="px-5 py-3 font-medium">Size</th>
                    <th className="px-5 py-3 font-medium">Storage</th>
                  </tr>
                </thead>

                <tbody>
                  {data?.largestTables.map((table) => (
                    <tr
                      key={`${table.schema}.${table.name}`}
                      className="border-t border-[#292d35] hover:bg-white/[0.025]"
                    >
                      <td className="px-5 py-3 font-medium">
                        <div className="flex items-center gap-2">
                          <Table2 size={15} className="text-[#3ecf8e]" />
                          {table.name}
                        </div>
                      </td>

                      <td className="px-5 py-3 text-[#9299a5]">
                        {table.schema}
                      </td>

                      <td className="px-5 py-3 text-[#9299a5]">
                        {formatBytes(table.size_bytes)}
                      </td>

                      <td className="px-5 py-3 text-[#9299a5]">
                        {table.size}
                      </td>
                    </tr>
                  ))}

                  {!loading && data?.largestTables.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-10 text-center text-sm text-[#858d9a]"
                      >
                        No tables found in this database.
                      </td>
                    </tr>
                  )}

                  {loading && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-10 text-center text-[#858d9a]"
                      >
                        Loading tables...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* QUICK ACTIONS */}
          <section className="rounded-lg border border-[#2b3039] bg-[#191c23]">
            <div className="border-b border-[#2b3039] px-5 py-4">
              <h2 className="text-sm font-semibold">Quick actions</h2>
              <p className="mt-1 text-xs text-[#858d9a]">
                Quickly access your database tools
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  name: "Browse tables",
                  description: "Explore your database tables",
                  icon: Table2,
                  href: "/table-editor",
                },
                {
                  name: "SQL Editor",
                  description: "Write and execute SQL queries",
                  icon: Code2,
                  href: "/sql-editor",
                },
                {
                  name: "API",
                  description: "Explore API endpoints",
                  icon: Network,
                  href: "/api-docs",
                },
                {
                  name: "Settings",
                  description: "Manage application settings",
                  icon: Settings,
                  href: "/settings",
                },
              ].map((action) => {
                const Icon = action.icon;

                return (
                  <a
                    key={action.name}
                    href={action.href}
                    className="rounded-lg border border-[#303641] p-4 transition hover:border-[#3ecf8e]/50 hover:bg-[#20252a]"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <Icon size={20} className="text-[#3ecf8e]" />
                      <ArrowUpRight
                        size={14}
                        className="text-[#737c89]"
                      />
                    </div>

                    <div className="text-sm font-medium">
                      {action.name}
                    </div>

                    <p className="mt-1 text-xs text-[#858d9a]">
                      {action.description}
                    </p>
                  </a>
                );
              })}
            </div>
          </section>

          {/* FOOTER */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#68717e]">
            <span className="flex items-center gap-2">
              <Zap size={13} />
              PostgreSQL Manager
            </span>

            <span>
              {data
                ? `PostgreSQL ${data.server.version}`
                : "Waiting for server"}
            </span>
          </div>
        </div>
      </main>
    </div>
  );
}
