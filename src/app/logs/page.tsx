"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, CircleHelp, FileClock, Info, RefreshCw, Trash2 } from "lucide-react";
import AppShell from "@/components/app-shell";
import { Alert, Badge, EmptyState, Modal, PageHeader, Panel, PanelHeader } from "@/components/ui";
import { formatBytes, formatDateTime, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

type LogLevel = "error" | "warning" | "info";
type LogEntry = { id: string; level: LogLevel; source: string; message: string; detail?: string; createdAt: string };
type ActivityRow = { pid: number; user_name: string | null; database_name: string | null; state: string | null; query: string; duration_seconds: number | null; wait_event: string | null; blocked_by: number[]; is_long_running: boolean };
type Stats = {
  active_connections: number;
  max_connections: number;
  deadlocks: number;
  temp_bytes: string;
  blks_read: string;
  blks_hit: string;
  cache_hit_percent: number | string | null;
  database_size: string;
  stats_reset: string | null;
  server_version: string;
  server_started_at: string;
};
type RuntimeMetrics = {
  application: { cpuPercent: number; rssBytes: number; heapUsedBytes: number };
  host: { totalMemoryBytes: number; freeMemoryBytes: number; operatingSystem: string };
};
type LogsResponse = {
  success: boolean;
  entries: LogEntry[];
  activity: ActivityRow[];
  stats: Stats | null;
  runtime?: RuntimeMetrics;
  warning?: string;
  fetchedAt: string;
};

function tone(level: LogLevel) { return level === "error" || level === "warning" ? "amber" : "green"; }

export default function LogsPage() {
  const { locale, t } = useI18n();
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [level, setLevel] = useState<"all" | LogLevel>("all");
  const [source, setSource] = useState("all");
  const [query, setQuery] = useState("");
  const [fetchedAt, setFetchedAt] = useState("");
  const [runtime, setRuntime] = useState<RuntimeMetrics | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/logs?limit=200", { cache: "no-store" });
      const result = (await response.json()) as LogsResponse;
      if (!result.success) throw new Error(t("Could not load logs."));
      setEntries(result.entries ?? []);
      setActivity(result.activity ?? []);
      setStats(result.stats ?? null);
      setRuntime(result.runtime ?? null);
      setWarning(result.warning ?? "");
      setFetchedAt(result.fetchedAt ?? "");
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not load logs."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  async function clearLogs() {
    setClearing(true);
    try {
      const response = await fetch("/api/logs", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || t("Could not clear logs."));
      setEntries([]);
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not clear logs."));
    } finally {
      setClearing(false);
    }
  }

  const sources = useMemo(() => Array.from(new Set(entries.map((entry) => entry.source))).sort(), [entries]);
  const filtered = useMemo(() => entries.filter((entry) => {
    if (level !== "all" && entry.level !== level) return false;
    if (source !== "all" && entry.source !== source) return false;
    const q = query.trim().toLowerCase();
    if (q && !(`${entry.message} ${entry.detail ?? ""} ${entry.source}`.toLowerCase().includes(q))) return false;
    return true;
  }), [entries, level, source, query]);

  return (
    <AppShell>
      <div className="page-shell">
        <PageHeader
          title={t("Logs")}
          description={t("Recent errors and database health events.")}
          actions={<><button onClick={() => setGuideOpen(true)} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs text-[var(--muted)] hover:bg-[var(--hover)]"><CircleHelp size={14} />{t("Log setup guide")}</button><button onClick={() => load(true)} disabled={loading || refreshing} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-50"><RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />{t("Refresh")}</button><button onClick={clearLogs} disabled={clearing || entries.length === 0} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-50"><Trash2 size={14} />{t("Clear logs")}</button></>}
        />

        {error && <Alert tone="error" onClose={() => setError("")}>{error}</Alert>}
        {warning && <Alert tone="warning" onClose={() => setWarning("")}>{warning}</Alert>}

        <Alert tone="info">
          {t("Application events are kept in memory (up to 200 entries). Database activity below is live, not a historical PostgreSQL log. Use the guide to configure PostgreSQL's own log files.")}
        </Alert>

        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[{ label: t("Active"), value: stats?.active_connections ?? activity.filter((row) => row.state === "active").length }, { label: t("Max connections"), value: stats?.max_connections ?? "—" }, { label: t("Deadlocks"), value: stats?.deadlocks ?? "—" }, { label: t("Application logs"), value: entries.length }].map((item) => (
            <div key={item.label} className="rounded-2xl border border-[var(--border)] bg-[var(--panel)] p-4"><div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{item.label}</div><div className="mt-2 text-2xl font-semibold tabular-nums text-[var(--fg-strong)]">{formatNumber(Number(item.value), locale)}</div></div>
          ))}
        </div>

        <Panel className="mb-5">
          <PanelHeader
            title={t("Server and database diagnostics")}
            description={stats?.stats_reset
              ? t("PostgreSQL statistics collected since {time}.", { time: formatDateTime(stats.stats_reset, locale) })
              : t("Current PostgreSQL counters and dashboard process resource usage.")}
          />
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: t("Database size"), value: stats?.database_size ?? "—", detail: stats?.server_version ? `PostgreSQL ${stats.server_version}` : "—" },
              { label: t("Shared buffer hit rate"), value: stats?.cache_hit_percent == null ? "—" : `${stats.cache_hit_percent}%`, detail: t("Higher is generally better; workload dependent.") },
              { label: t("Temporary data written"), value: stats?.temp_bytes ?? "—", detail: t("Disk writes from temporary query files.") },
              { label: t("Dashboard process CPU"), value: runtime ? `${runtime.application.cpuPercent.toFixed(1)}%` : "—", detail: runtime?.host.operatingSystem ?? t("Unavailable") },
              { label: t("Dashboard process RAM"), value: runtime ? formatBytes(runtime.application.rssBytes) : "—", detail: runtime ? t("Heap used: {size}", { size: formatBytes(runtime.application.heapUsedBytes) }) : t("Unavailable") },
              { label: t("Host available RAM"), value: runtime ? formatBytes(runtime.host.freeMemoryBytes) : "—", detail: runtime ? t("of {size} total", { size: formatBytes(runtime.host.totalMemoryBytes) }) : t("Unavailable") },
              { label: t("Database deadlocks"), value: stats ? formatNumber(stats.deadlocks, locale) : "—", detail: t("Since PostgreSQL statistics were last reset.") },
              { label: t("PostgreSQL version"), value: stats?.server_version ?? "—", detail: stats?.server_started_at ? t("Started {time}", { time: formatDateTime(stats.server_started_at, locale) }) : "—" },
            ].map((item) => (
              <div key={item.label} className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">{item.label}</div>
                <div className="mt-2 truncate text-lg font-semibold tabular-nums text-[var(--fg-strong)]" title={item.value}>{item.value}</div>
                <div className="mt-1 truncate text-[10px] text-[var(--muted)]" title={item.detail}>{item.detail}</div>
              </div>
            ))}
          </div>
          <p className="border-t border-[var(--border)] px-5 py-3 text-[10px] leading-relaxed text-[var(--muted)]">
            {t("CPU and RAM here describe the Node.js dashboard process and its host, not the PostgreSQL server.")}
          </p>
        </Panel>

        <div className="grid gap-5 xl:grid-cols-2">
          <Panel className="min-w-0">
            <PanelHeader title={t("System logs")} description={fetchedAt ? formatDateTime(fetchedAt, locale) : t("Recent errors and database health events.")} actions={<FileClock size={16} className="text-[var(--muted)]" />} />
            <div className="flex flex-wrap gap-2 border-b border-[var(--border)] p-3">
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Search")} className="min-w-[140px] flex-1 rounded-xl border border-[var(--border)] px-3 py-2 text-xs" />
              <select value={level} onChange={(event) => setLevel(event.target.value as "all" | LogLevel)} className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs"><option value="all">{t("All levels")}</option><option value="error">{t("Errors")}</option><option value="warning">{t("Warnings")}</option><option value="info">{t("Info")}</option></select>
              <select value={source} onChange={(event) => setSource(event.target.value)} className="rounded-xl border border-[var(--border)] px-3 py-2 text-xs"><option value="all">{t("All sources")}</option>{sources.map((item) => <option key={item} value={item}>{item}</option>)}</select>
            </div>
            {loading ? <div className="p-10 text-center text-xs text-[var(--muted)]"><RefreshCw className="mx-auto mb-3 animate-spin" size={18} />{t("Loading...")}</div> : filtered.length === 0 ? <EmptyState icon={Info} title={t("No log entries yet.")} /> : <div className="max-h-[520px] overflow-y-auto">{filtered.map((entry) => <div key={entry.id} className="border-b border-[var(--border)] px-4 py-3 last:border-0"><div className="flex flex-wrap items-center gap-2"><Badge tone={tone(entry.level)}>{t(entry.level === "error" ? "Error" : entry.level === "warning" ? "Warning" : "Info")}</Badge><span className="text-[10px] text-[var(--muted)]">{entry.source}</span><span className="ml-auto text-[10px] text-[var(--muted)]">{formatDateTime(entry.createdAt, locale)}</span></div><p className="mt-2 break-words text-xs font-medium text-[var(--fg-strong)]">{entry.message}</p>{entry.detail && <p className="mt-1 break-words font-mono text-[10px] leading-5 text-[var(--muted)]">{entry.detail}</p>}</div>)}</div>}
          </Panel>

          <Panel className="min-w-0">
            <PanelHeader title={t("Database activity")} description={t("No long-running or blocked queries.")} actions={<Activity size={16} className="text-[var(--muted)]" />} />
            {activity.length === 0 ? <EmptyState icon={AlertTriangle} title={t("No long-running or blocked queries.")} /> : <div className="max-h-[520px] overflow-auto">{activity.map((row) => <div key={row.pid} className="border-b border-[var(--border)] px-4 py-3 last:border-0"><div className="flex flex-wrap items-center gap-2"><Badge tone={row.blocked_by.length || row.is_long_running ? "amber" : "green"}>{t(row.state ?? "Unknown")}</Badge><span className="font-mono text-[10px] text-[var(--muted)]">PID {row.pid}</span>{row.database_name && <span className="text-[10px] text-[var(--muted)]">{row.database_name}</span>}{row.user_name && <span className="text-[10px] text-[var(--muted)]">{row.user_name}</span>}{row.duration_seconds !== null && <span className="ml-auto text-[10px] text-[var(--muted)]">{row.duration_seconds}s</span>}</div><p className="mt-2 line-clamp-3 break-all font-mono text-[10px] leading-5 text-[var(--muted)]">{row.query}</p>{row.blocked_by.length > 0 && <p className="mt-1 text-[10px] text-[var(--accent)]">{t("Blocked by")} {row.blocked_by.join(", ")}</p>}</div>)}</div>}
          </Panel>
        </div>
      </div>
      {guideOpen && (
        <Modal
          title={t("PostgreSQL log setup")}
          description={t("Database server logs are separate from the dashboard's in-memory application events.")}
          onClose={() => setGuideOpen(false)}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs leading-5 text-[var(--text-2)]">
            <p>{t("On the PostgreSQL server, configure postgresql.conf (or the managed-service logging settings), then reload or restart PostgreSQL as required by the setting.")}</p>
            <pre className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-[11px] leading-5">{`logging_collector = on
log_destination = 'stderr'
log_connections = on
log_disconnections = on
log_line_prefix = '%m [%p] %u@%d '
log_min_duration_statement = 1000`}</pre>
            <p>{t("Find the active log directory with SHOW log_directory; and SHOW log_filename;. The dashboard does not read server log files; use the host's journal, container logs or your managed PostgreSQL provider's log viewer.")}</p>
            <p className="rounded-md border border-amber-500/20 bg-amber-500/5 p-3 text-[var(--muted)]">
              {t("Avoid log_statement = 'all' on production unless necessary: SQL logs can contain personal data, secrets and large amounts of traffic. Restrict log-file permissions and retention.")}
            </p>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
