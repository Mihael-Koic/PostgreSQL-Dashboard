
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Code2,
  Database,
  HardDrive,
  Network,
  RefreshCw,
  Settings,
  Table2,
  Zap,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import { useI18n } from "@/lib/i18n";

type DashboardData = {
  success: boolean;
  mode?: "demo";
  metrics: {
    databases: number;
    storageBytes: string | number;
    tables: number;
    connections: number;
    activeConnections: number;
    idleConnections: number;
  };
  server: {
    host?: string;
    port?: number;
    database: string;
    version: string;
    maxConnections: number;
    startedAt: string;
    serverTime: string;
    uptimeSeconds: number;
  };
  runtime?: {
    application: {
      cpuPercent: number;
      rssBytes: number;
      heapUsedBytes: number;
      heapTotalBytes: number;
      externalBytes: number;
      uptimeSeconds: number;
      nodeVersion: string;
      platform: string;
      architecture: string;
    };
    host: {
      cpuCount: number;
      totalMemoryBytes: number;
      freeMemoryBytes: number;
      uptimeSeconds: number;
      operatingSystem: string;
    };
  };
  largestTables: {
    schema: string;
    name: string;
    size_bytes: string | number;
    size: string;
  }[];
};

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
  const { t } = useI18n();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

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
        throw new Error(result.error || t("Dashboard data could not be loaded."));
      }

      setData(result);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Could not connect to PostgreSQL.")
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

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
    <AppShell>
      <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
          {/* PAGE TITLE */}
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {t("Dashboard")}
              </h1>
              <p className="mt-1 text-sm text-[var(--muted)]">
                {t("Overview of your PostgreSQL server and databases.")}
              </p>
            </div>

            <button
              onClick={() => loadDashboard(true)}
              disabled={loading || refreshing}
              className="flex items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={refreshing ? "animate-spin" : ""}
              />
              {refreshing ? t("Refreshing...") : t("Refresh")}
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
                    : data?.mode === "demo"
                      ? "bg-amber-500"
                      : "bg-[var(--accent)]"
              }`}
            />

            <span
              className={
                loading
                  ? "text-yellow-400"
                  : error
                    ? "text-red-400"
                    : data?.mode === "demo"
                      ? "text-amber-500"
                      : "text-[var(--accent)]"
              }
            >
              {loading
                ? t("Checking connection")
                : error
                  ? t("Connection error")
                  : data?.mode === "demo"
                    ? t("Interactive demo")
                    : t("PostgreSQL connected")}
            </span>

            <span className="text-[var(--muted-3)]">•</span>
            <span className="text-[var(--muted)]">
              {data?.mode === "demo" ? t("Isolated sample data") : t("Local development")}
            </span>

            {data && (
              <>
                <span className="text-[var(--muted-3)]">•</span>
                <span className="text-[var(--muted)]">
                  {t("Database")}: {data.server.database}
                </span>
              </>
            )}
          </div>

          {error && (
            <div className="mb-6 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
              <div className="font-medium">{t("Dashboard error")}</div>
              <p className="mt-1">{error}</p>
              <button
                onClick={() => loadDashboard(true)}
                className="mt-3 underline"
              >
                {t("Try again")}
              </button>
            </div>
          )}

          {/* STATISTICS */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: t("Databases"),
                value: data ? data.metrics.databases.toString() : loading ? "..." : "—",
                detail: t("Registered databases"),
                icon: Database,
              },
              {
                label: t("Tables"),
                value: data ? data.metrics.tables.toString() : loading ? "..." : "—",
                detail: t("In selected database"),
                icon: Table2,
              },
              {
                label: t("Connections"),
                value: data ? data.metrics.connections.toString() : loading ? "..." : "—",
                detail: data
                  ? `${data.metrics.activeConnections} ${t("active connections")}`
                  : t("Current database"),
                icon: Activity,
              },
              {
                label: t("Storage"),
                value: data
                  ? formatBytes(data.metrics.storageBytes)
                  : loading
                    ? "..."
                    : "—",
                detail: t("Total database storage"),
                icon: HardDrive,
              },
            ].map((card) => {
              const Icon = card.icon;

              return (
                <div
                  key={card.label}
                  className="rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--muted-2)]">
                      {card.label}
                    </span>
                    <Icon size={17} className="text-[var(--muted-3)]" />
                  </div>

                  <div className="mt-5 text-3xl font-semibold tracking-tight">
                    {card.value}
                  </div>

                  <div className="mt-2 text-[11px] text-[var(--muted-3)]">
                    {card.detail}
                  </div>
                </div>
              );
            })}
          </div>

          {/* SERVER + CONNECTIONS */}
          <div className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-3">
            <section className="rounded-lg border border-[var(--border)] bg-[var(--panel)] xl:col-span-2">
              <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold">{t("Server status")}</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {data?.mode === "demo"
                      ? t("Sample PostgreSQL instance information")
                      : t("PostgreSQL instance information")}
                  </p>
                </div>

                <span className="rounded border border-[var(--border-2)] px-2 py-1 text-[10px] text-[var(--muted-2)]">
                  {data?.mode === "demo" ? "DEMO" : "LOCAL"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-2">
                {[
                  [t("Server"), data?.server.host || "postgres-db"],
                  [t("Port"), String(data?.server.port || 5432)],
                  [t("Engine"), "PostgreSQL"],
                  [t("Version"), data?.server.version || "—"],
                  [t("Database"), data?.server.database || "—"],
                  [
                    "Uptime",
                    data ? formatUptime(data.server.uptimeSeconds) : "—",
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <div className="mb-1.5 text-[11px] text-[var(--muted)]">
                      {label}
                    </div>
                    <div className="break-all text-sm font-medium">
                      {loading ? t("Loading...") : value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mx-5 mb-5 flex items-start gap-2.5 rounded-md border border-[var(--border-2)] bg-[var(--hover)] p-3">
                <Activity
                  size={16}
                  className={`mt-0.5 ${
                    connected ? "text-[var(--accent)]" : "text-red-400"
                  }`}
                />

                <div>
                  <div className="text-xs font-medium">
                    {loading
                      ? t("Connecting to PostgreSQL...")
                      : error
                        ? t("PostgreSQL connection failed")
                        : data?.mode === "demo"
                          ? t("Demo environment ready")
                          : t("PostgreSQL connection established")}
                  </div>

                  <p className="mt-1 text-[11px] text-[var(--muted-2)]">
                    {error ||
                      (data?.mode === "demo"
                        ? t("This interactive sandbox uses isolated sample data. No PostgreSQL server is connected.")
                        : data
                          ? t("Connected to {database}. Server information loaded successfully.", { database: data.server.database })
                          : t("Waiting for server information."))}
                  </p>
                </div>
              </div>
            </section>

            {/* CONNECTION POOL */}
            <section className="rounded-lg border border-[var(--border)] bg-[var(--panel)]">
              <div className="border-b border-[var(--border)] px-5 py-4">
                <h2 className="text-sm font-semibold">{t("Connections")}</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {t("Current database activity")}
                </p>
              </div>

              <div className="p-5">
                <div className="mb-2 flex items-end justify-between">
                  <span className="text-3xl font-semibold">
                    {data?.metrics.connections ?? "—"}
                  </span>
                  <span className="text-xs text-[var(--muted)]">
                    / {data?.server.maxConnections ?? "—"} {t("max")}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-[var(--border-4)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all"
                    style={{ width: `${connectionPercentage}%` }}
                  />
                </div>

                <div className="mt-5 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--muted-2)]">{t("Active")}</span>
                    <span className="font-medium text-[var(--accent)]">
                      {data?.metrics.activeConnections ?? "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--muted-2)]">{t("Idle")}</span>
                    <span className="font-medium">
                      {data?.metrics.idleConnections ?? "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--muted-2)]">{t("Usage")}</span>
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

          <section className="mb-6 rounded-lg border border-[var(--border)] bg-[var(--panel)]">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <h2 className="text-sm font-semibold">{t("System resources")}</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t("Live usage of the dashboard process and the host running it.")}
              </p>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                  <span>{t("Dashboard CPU")}</span>
                  <Activity size={14} />
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums">
                  {data?.runtime ? `${data.runtime.application.cpuPercent.toFixed(1)}%` : "—"}
                </div>
                <p className="mt-1 text-[10px] text-[var(--muted)]">
                  {t("of {count} host CPU cores", { count: data?.runtime?.host.cpuCount ?? 0 })}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                  <span>{t("Dashboard RAM")}</span>
                  <HardDrive size={14} />
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums">
                  {data?.runtime ? formatBytes(data.runtime.application.rssBytes) : "—"}
                </div>
                <p className="mt-1 text-[10px] text-[var(--muted)]">
                  {data?.runtime
                    ? t("Heap: {used} / {total}", {
                        used: formatBytes(data.runtime.application.heapUsedBytes),
                        total: formatBytes(data.runtime.application.heapTotalBytes),
                      })
                    : t("Application process memory")}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                  <span>{t("Host RAM")}</span>
                  <Database size={14} />
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums">
                  {data?.runtime ? formatBytes(data.runtime.host.freeMemoryBytes) : "—"}
                </div>
                <p className="mt-1 text-[10px] text-[var(--muted)]">
                  {data?.runtime
                    ? t("Free of {total}", { total: formatBytes(data.runtime.host.totalMemoryBytes) })
                    : t("Available system memory")}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                  <span>{t("Operating system")}</span>
                  <Network size={14} />
                </div>
                <div className="mt-3 truncate text-sm font-semibold" title={data?.runtime?.host.operatingSystem}>
                  {data?.runtime?.host.operatingSystem ?? "—"}
                </div>
                <p className="mt-1 text-[10px] text-[var(--muted)]">
                  {data?.runtime
                    ? t("Node.js {version} · {arch}", {
                        version: data.runtime.application.nodeVersion,
                        arch: data.runtime.application.architecture,
                      })
                    : t("Dashboard runtime information")}
                </p>
                {data?.runtime && (
                  <p className="mt-1 text-[10px] text-[var(--muted)]">
                    {t("Host uptime: {time}", { time: formatUptime(data.runtime.host.uptimeSeconds) })}
                  </p>
                )}
              </div>
            </div>
            <p className="border-t border-[var(--border)] px-5 py-3 text-[10px] leading-relaxed text-[var(--muted)]">
              {t("These metrics describe the dashboard's Node.js process and its host, not the PostgreSQL process. For a database on another host or container, use monitoring on that machine.")}
            </p>
          </section>

          {/* LARGEST TABLES */}
          <section className="mb-6 rounded-lg border border-[var(--border)] bg-[var(--panel)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">{t("Largest tables")}</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {t("Tables using the most storage in the current database")}
                </p>
              </div>

              <a
                href="/table-editor"
                className="flex items-center gap-1 text-xs text-[var(--accent)] hover:underline"
              >
                {t("Table Editor")}
                <ArrowUpRight size={14} />
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--row)] text-xs text-[var(--muted)]">
                  <tr>
                    <th className="px-5 py-3 font-medium">{t("Table")}</th>
                    <th className="px-5 py-3 font-medium">{t("Schema")}</th>
                    <th className="px-5 py-3 font-medium">{t("Size")}</th>
                    <th className="px-5 py-3 font-medium">{t("Storage")}</th>
                  </tr>
                </thead>

                <tbody>
                  {data?.largestTables.map((table) => (
                    <tr
                      key={`${table.schema}.${table.name}`}
                      className="border-t border-[var(--border-3)] hover:bg-[var(--row)]"
                    >
                      <td className="px-5 py-3 font-medium">
                        <div className="flex items-center gap-2">
                          <Table2 size={15} className="text-[var(--accent)]" />
                          {table.name}
                        </div>
                      </td>

                      <td className="px-5 py-3 text-[var(--muted-2)]">
                        {table.schema}
                      </td>

                      <td className="px-5 py-3 text-[var(--muted-2)]">
                        {formatBytes(table.size_bytes)}
                      </td>

                      <td className="px-5 py-3 text-[var(--muted-2)]">
                        {table.size}
                      </td>
                    </tr>
                  ))}

                  {!loading && data?.largestTables.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-10 text-center text-sm text-[var(--muted)]"
                      >
                        {t("No tables found in this database.")}
                      </td>
                    </tr>
                  )}

                  {loading && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-10 text-center text-[var(--muted)]"
                      >
                        {t("Loading tables...")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* QUICK ACTIONS */}
          <section className="rounded-lg border border-[var(--border)] bg-[var(--panel)]">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <h2 className="text-sm font-semibold">{t("Quick actions")}</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t("Quickly access your database tools")}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  name: t("Browse tables"),
                  description: t("Explore your database tables"),
                  icon: Table2,
                  href: "/table-editor",
                },
                {
                  name: t("SQL Editor"),
                  description: t("Write and execute SQL queries"),
                  icon: Code2,
                  href: "/sql-editor",
                },
                {
                  name: t("API"),
                  description: t("Explore API endpoints"),
                  icon: Network,
                  href: "/api-docs",
                },
                {
                  name: t("Settings"),
                  description: t("Manage application settings"),
                  icon: Settings,
                  href: "/settings",
                },
              ].map((action) => {
                const Icon = action.icon;

                return (
                  <a
                    key={action.name}
                    href={action.href}
                    className="rounded-lg border border-[var(--border-2)] p-4 transition hover:border-[var(--accent)]/50 hover:bg-[var(--panel-2)]"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <Icon size={20} className="text-[var(--accent)]" />
                      <ArrowUpRight
                        size={14}
                        className="text-[var(--muted-3)]"
                      />
                    </div>

                    <div className="text-sm font-medium">
                      {action.name}
                    </div>

                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {action.description}
                    </p>
                  </a>
                );
              })}
            </div>
          </section>

          {/* FOOTER */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[var(--muted-3)]">
            <span className="flex items-center gap-2">
              <Zap size={13} />
              {t("PostgreSQL Manager")}
            </span>

            <span>
              {data?.mode === "demo"
                ? t("Interactive sample data")
                : data
                  ? `PostgreSQL ${data.server.version}`
                  : t("Waiting for server")}
            </span>
          </div>
        </div>
    </AppShell>
  );
}
