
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
    uptimeSeconds: number;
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
    <AppShell>
      <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
          {/* PAGE TITLE */}
          <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                Dashboard
              </h1>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Overview of your PostgreSQL server and databases.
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
                ? "Checking connection"
                : error
                  ? "Connection error"
                  : data?.mode === "demo"
                    ? "Interactive demo"
                    : "PostgreSQL connected"}
            </span>

            <span className="text-[var(--muted-3)]">•</span>
            <span className="text-[var(--muted)]">
              {data?.mode === "demo" ? "Isolated sample data" : "Local development"}
            </span>

            {data && (
              <>
                <span className="text-[var(--muted-3)]">•</span>
                <span className="text-[var(--muted)]">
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
                  <h2 className="text-sm font-semibold">Server status</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {data?.mode === "demo"
                      ? "Sample PostgreSQL instance information"
                      : "PostgreSQL instance information"}
                  </p>
                </div>

                <span className="rounded border border-[var(--border-2)] px-2 py-1 text-[10px] text-[var(--muted-2)]">
                  {data?.mode === "demo" ? "DEMO" : "LOCAL"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-2">
                {[
                  ["Server", data?.server.host || "postgres-db"],
                  ["Port", String(data?.server.port || 5432)],
                  ["Engine", "PostgreSQL"],
                  ["Version", data?.server.version || "—"],
                  ["Database", data?.server.database || "—"],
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
                      {loading ? "Loading..." : value}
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
                      ? "Connecting to PostgreSQL..."
                      : error
                        ? "PostgreSQL connection failed"
                        : data?.mode === "demo"
                          ? "Demo environment ready"
                          : "PostgreSQL connection established"}
                  </div>

                  <p className="mt-1 text-[11px] text-[var(--muted-2)]">
                    {error ||
                      (data?.mode === "demo"
                        ? "This interactive sandbox uses isolated sample data. No PostgreSQL server is connected."
                        : data
                          ? `Connected to ${data.server.database}. Server information loaded successfully.`
                          : "Waiting for server information.")}
                  </p>
                </div>
              </div>
            </section>

            {/* CONNECTION POOL */}
            <section className="rounded-lg border border-[var(--border)] bg-[var(--panel)]">
              <div className="border-b border-[var(--border)] px-5 py-4">
                <h2 className="text-sm font-semibold">Connections</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Current database activity
                </p>
              </div>

              <div className="p-5">
                <div className="mb-2 flex items-end justify-between">
                  <span className="text-3xl font-semibold">
                    {data?.metrics.connections ?? "—"}
                  </span>
                  <span className="text-xs text-[var(--muted)]">
                    / {data?.server.maxConnections ?? "—"} max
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
                    <span className="text-[var(--muted-2)]">Active</span>
                    <span className="font-medium text-[var(--accent)]">
                      {data?.metrics.activeConnections ?? "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--muted-2)]">Idle</span>
                    <span className="font-medium">
                      {data?.metrics.idleConnections ?? "—"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--muted-2)]">Usage</span>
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
          <section className="mb-6 rounded-lg border border-[var(--border)] bg-[var(--panel)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold">Largest tables</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Tables using the most storage in the current database
                </p>
              </div>

              <a
                href="/table-editor"
                className="flex items-center gap-1 text-xs text-[var(--accent)] hover:underline"
              >
                Table Editor
                <ArrowUpRight size={14} />
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--row)] text-xs text-[var(--muted)]">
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
                        No tables found in this database.
                      </td>
                    </tr>
                  )}

                  {loading && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-10 text-center text-[var(--muted)]"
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
          <section className="rounded-lg border border-[var(--border)] bg-[var(--panel)]">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <h2 className="text-sm font-semibold">Quick actions</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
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
              PostgreSQL Manager
            </span>

            <span>
              {data?.mode === "demo"
                ? "Interactive sample data"
                : data
                  ? `PostgreSQL ${data.server.version}`
                  : "Waiting for server"}
            </span>
          </div>
        </div>
    </AppShell>
  );
}
