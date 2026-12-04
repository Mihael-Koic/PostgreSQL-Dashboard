"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Check,
  CheckCircle2,
  Clipboard,
  Clock,
  Cpu,
  Database,
  Eye,
  EyeOff,
  FileCode,
  HardDrive,
  KeyRound,
  Languages,
  Lock,
  Moon,
  Palette,
  RefreshCw,
  Server,
  ShieldCheck,
  Sun,
  Terminal,
  XCircle,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import { Alert, Badge, PageHeader, Panel, PanelHeader, StatCard } from "@/components/ui";
import { formatDateTime, formatDuration, formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useTheme, type AccentColor } from "@/lib/theme";

type EnvLine = { type: "blank" | "comment" | "entry" | "raw"; raw?: string; key?: string; value?: string; sensitive?: boolean; masked?: boolean };
type EnvResponse = { success: boolean; error?: string; file: string | null; path: string | null; lines: EnvLine[]; revealed: boolean };
type SettingsResponse = {
  success: boolean;
  error?: string;
  server: { database: string; user: string; version: string; serverVersion: string; encoding: string; timezone: string; maxConnections: number; sharedBuffers: string; workMem: string; maintenanceWorkMem: string; statementTimeout: string; idleInTransactionTimeout: string | null; transactionIsolation: string; ssl: string | null; databaseSize: string; startedAt: string | null; uptimeSeconds: number };
  connection: { host: string; port: number; user: string; database: string; passwordConfigured: boolean; sslMode: string | null };
  app: { nodeVersion: string; platform: string; architecture: string; environment: string; backupDirectory: string };
  pool: { total: number; idle: number; waiting: number; max: number };
};

function Row({ label, value, mono = true }: { label: string; value: string | number | null | undefined; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-[var(--border)] px-5 py-3.5 first:border-t-0">
      <span className="text-xs text-[var(--muted)]">{label}</span>
      <span className={`max-w-[65%] truncate text-right text-[11px] text-[var(--text-2)] ${mono ? "font-mono" : ""}`} title={String(value ?? "")}>
        {value ?? "—"}
      </span>
    </div>
  );
}

type Tab = "appearance" | "connection" | "server" | "application" | "environment";

const accentOptions: { value: AccentColor; label: string; swatch: string }[] = [
  { value: "orange", label: "Orange", swatch: "#c2410c" },
  { value: "green", label: "Green", swatch: "#137a52" },
  { value: "blue", label: "Blue", swatch: "#1d4ed8" },
  { value: "purple", label: "Purple", swatch: "#7e22ce" },
  { value: "rose", label: "Rose", swatch: "#be123c" },
];

export default function SettingsPage() {
  const { t, locale, setLocale } = useI18n();
  const { theme, setTheme, accentColor, setAccentColor } = useTheme();
  const [tab, setTab] = useState<Tab>("appearance");
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [env, setEnv] = useState<EnvResponse | null>(null);
  const [envLoading, setEnvLoading] = useState(true);
  const [envError, setEnvError] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const loadSettings = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/settings", { cache: "no-store" });
      const result = (await response.json()) as SettingsResponse;
      if (!response.ok || !result.success) throw new Error(result.error || "Could not load settings.");
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load settings.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadEnv = useCallback(async (reveal = false) => {
    if (reveal) setRevealing(true); else setEnvLoading(true);
    setEnvError("");
    try {
      const response = await fetch(`/api/settings/env${reveal ? "?reveal=1" : ""}`, { cache: "no-store" });
      const result = (await response.json()) as EnvResponse;
      if (!response.ok || !result.success) throw new Error(result.error || "Could not load the environment file.");
      setEnv(result);
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Could not load the environment file.");
    } finally {
      setEnvLoading(false);
      setRevealing(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    loadEnv();
  }, [loadSettings, loadEnv]);

  async function testConnection() {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await fetch("/api/connection/test", { method: "POST" });
      const result = await response.json();
      if (!response.ok || !result.success || !result.ok) throw new Error(result.error || "Connection test failed.");
      setTestResult({ ok: true, message: result.message || `Connected in ${result.latency ?? 0} ms.` });
    } catch (err) {
      setTestResult({ ok: false, message: err instanceof Error ? err.message : "Connection test failed." });
    } finally {
      setTesting(false);
    }
  }

  async function copyEnvTemplate() {
    if (!data) return;
    const template = [
      `PGHOST=${data.connection.host}`,
      `PGPORT=${data.connection.port}`,
      `PGUSER=${data.connection.user}`,
      `PGPASSWORD=your-password`,
      `PGDATABASE=${data.connection.database}`,
      `BACKUP_DIR=${data.app.backupDirectory}`,
      `PG_DUMP_PATH=pg_dump`,
      `PSQL_PATH=psql`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(template);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Clipboard access was denied by the browser.");
    }
  }

  const poolUsage = data ? Math.min(100, Math.round((data.pool.total / Math.max(data.pool.max, 1)) * 100)) : 0;
  const tabs: { id: Tab; label: string }[] = [
    { id: "appearance", label: t("Appearance") },
    { id: "connection", label: t("Connection") },
    { id: "server", label: t("Server") },
    { id: "application", label: t("Application") },
    { id: "environment", label: t("Environment") },
  ];

  return (
    <AppShell>
      <div className="page-shell">
        <PageHeader
          title={t("Settings")}
          description={t("Runtime configuration, server information and connection diagnostics.")}
          actions={
            <>
              <button onClick={testConnection} disabled={testing} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs font-medium text-[var(--fg-strong)] transition hover:bg-[var(--hover)] disabled:opacity-50">
                {testing ? <RefreshCw size={14} className="animate-spin" /> : <Activity size={14} />}
                {t("Test connection")}
              </button>
              <button onClick={() => loadSettings(true)} disabled={loading || refreshing} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2.5 text-xs text-[var(--muted)] transition hover:bg-[var(--hover)] disabled:opacity-50">
                <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
                {t("Refresh")}
              </button>
            </>
          }
        />

        {error && <Alert tone="error" onClose={() => setError("")}>{error}</Alert>}
        {testResult && (
          <Alert tone={testResult.ok ? "success" : "error"} onClose={() => setTestResult(null)}>
            <span className="flex items-center gap-2">{testResult.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}{testResult.message}</span>
          </Alert>
        )}

        <div className="mb-5 flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-3 py-2 text-xs font-medium transition ${tab === item.id ? "bg-[var(--accent-muted)] text-[var(--accent)]" : "text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--fg-strong)]"}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "appearance" && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel>
              <PanelHeader title={t("Appearance")} description={t("Theme")} actions={<Palette size={16} className="text-[var(--accent)]" />} />
              <div className="p-5">
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => setTheme("light")} className={`rounded-2xl border p-4 text-left transition ${theme === "light" ? "border-[var(--accent)] bg-[var(--accent-muted)]" : "border-[var(--border)] bg-[var(--panel)] hover:bg-[var(--hover)]"}`}>
                    <Sun size={20} className="mb-3 text-[var(--accent)]" />
                    <div className="text-sm font-semibold text-[var(--fg-strong)]">{t("Light mode")}</div>
                    <div className="mt-1 text-xs text-[var(--muted)]">{t("White background with selected accent")}</div>
                  </button>
                  <button onClick={() => setTheme("dark")} className={`rounded-2xl border p-4 text-left transition ${theme === "dark" ? "border-[var(--accent)] bg-[var(--accent-muted)]" : "border-[var(--border)] bg-[var(--panel)] hover:bg-[var(--hover)]"}`}>
                    <Moon size={20} className="mb-3 text-[var(--accent)]" />
                    <div className="text-sm font-semibold text-[var(--fg-strong)]">{t("Dark mode")}</div>
                    <div className="mt-1 text-xs text-[var(--muted)]">{t("Dark background with selected accent")}</div>
                  </button>
                </div>
                <div className="mt-5 border-t border-[var(--border)] pt-5">
                  <div className="flex items-center gap-2 text-sm font-medium text-[var(--fg-strong)]">
                    <Palette size={16} className="text-[var(--accent)]" />
                    {t("Accent color")}
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted)]">{t("Choose an accent color for buttons and highlights.")}</p>
                  <div role="group" aria-label={t("Accent color")} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {accentOptions.map((option) => {
                      const selected = accentColor === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-label={`${t("Select accent color")}: ${t(option.label)}`}
                          aria-pressed={selected}
                          onClick={() => setAccentColor(option.value)}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--accent-muted)]"
                              : "border-[var(--border)] bg-[var(--panel)] hover:bg-[var(--hover)]"
                          }`}
                        >
                          <span className="h-4 w-4 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: option.swatch }} />
                          <span className="text-xs font-medium text-[var(--fg-strong)]">{t(option.label)}</span>
                          {selected && <Check size={14} className="ml-auto text-[var(--accent)]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Panel>
            <Panel>
              <PanelHeader title={t("Language")} description={t("Croatian / English")} actions={<Languages size={16} className="text-[var(--accent)]" />} />
              <div className="p-5">
                <div className="grid grid-cols-2 gap-3">
                  <button onClick={() => setLocale("en")} className={`rounded-2xl border p-4 text-sm font-semibold ${locale === "en" ? "border-[var(--accent)] bg-[var(--accent-muted)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--fg-strong)] hover:bg-[var(--hover)]"}`}>English</button>
                  <button onClick={() => setLocale("hr")} className={`rounded-2xl border p-4 text-sm font-semibold ${locale === "hr" ? "border-[var(--accent)] bg-[var(--accent-muted)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--fg-strong)] hover:bg-[var(--hover)]"}`}>Hrvatski</button>
                </div>
                <p className="mt-4 text-xs text-[var(--muted)]">{t("Theme")} · {t("Language")}</p>
              </div>
            </Panel>
          </div>
        )}

        {data && tab === "connection" && (
          <Panel>
            <PanelHeader title={t("Connection")} description={t("Values from your current login session.")} actions={<Badge tone="neutral">{data.app.environment}</Badge>} />
            <div>
              <Row label={t("Host")} value={data.connection.host} />
              <Row label={t("Port")} value={data.connection.port} />
              <Row label={t("User")} value={data.connection.user} />
              <Row label={t("Database")} value={data.connection.database} />
              <Row label={t("Password")} value={data.connection.passwordConfigured ? t("•••••••• (configured)") : t("not set")} />
              <Row label={t("SSL mode")} value={data.connection.sslMode ?? "default"} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-4">
              <p className="max-w-xl text-[10px] leading-relaxed text-[var(--muted)]">{t("Connection passwords come from the login session. The environment viewer can reveal values stored on the server.")}</p>
              <button onClick={copyEnvTemplate} className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-[11px] text-[var(--text-2)] hover:bg-[var(--hover)]">
                <Clipboard size={12} />{copied ? t("Copied!") : t("Copy .env template")}
              </button>
            </div>
          </Panel>
        )}

        {data && tab === "server" && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label={t("Version")} value={`v${data.server.serverVersion}`} detail={data.server.encoding} icon={Server} />
              <StatCard label={t("Uptime")} value={formatDuration(data.server.uptimeSeconds)} detail={data.server.startedAt ? `${t("Since")} ${formatDateTime(data.server.startedAt, locale)}` : t("Unknown")} icon={Clock} />
              <StatCard label={t("Database size")} value={data.server.databaseSize} detail={data.server.database} icon={HardDrive} />
              <StatCard label={t("Pool connections")} value={`${data.pool.total}/${data.pool.max}`} detail={`${data.pool.idle} ${t("idle")} · ${data.pool.waiting} ${t("waiting")}`} icon={Activity} />
            </div>
            <Panel>
              <PanelHeader title={t("Server")} description={t("Read-only values from current_setting().")} actions={<Database size={16} className="text-[var(--muted)]" />} />
              <div>
                <Row label={t("Version")} value={data.server.version.split(",")[0]} />
                <Row label={t("Timezone")} value={data.server.timezone} />
                <Row label={t("Max connections")} value={formatNumber(data.server.maxConnections, locale)} />
                <Row label={t("Shared buffers")} value={data.server.sharedBuffers} />
                <Row label={t("Work mem")} value={data.server.workMem} />
                <Row label={t("Maintenance work mem")} value={data.server.maintenanceWorkMem} />
                <Row label={t("Statement timeout")} value={data.server.statementTimeout} />
                <Row label={t("Idle transaction timeout")} value={data.server.idleInTransactionTimeout ?? "—"} />
                <Row label={t("Default isolation")} value={data.server.transactionIsolation} />
                <Row label={t("SSL")} value={data.server.ssl ?? "off"} />
              </div>
            </Panel>
            <Panel>
              <PanelHeader title={t("Connection pool")} description={t("{usage}% of the maximum in use", { usage: poolUsage })} actions={<Activity size={16} className="text-[var(--muted)]" />} />
              <div className="p-5">
                <div className="mb-4 h-2 overflow-hidden rounded-full bg-[var(--hover)]"><div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${poolUsage}%` }} /></div>
                <div className="grid grid-cols-2 gap-3 text-[11px] sm:grid-cols-4">
                  {[{ label: t("Total"), value: data.pool.total }, { label: t("Idle"), value: data.pool.idle }, { label: t("Waiting"), value: data.pool.waiting }, { label: t("Maximum"), value: data.pool.max }].map((item) => (
                    <div key={item.label} className="rounded-xl border border-[var(--border)] bg-[var(--panel-2)] px-3 py-2.5"><div className="text-[10px] text-[var(--muted)]">{item.label}</div><div className="mt-1 text-base font-semibold text-[var(--fg-strong)]">{item.value}</div></div>
                  ))}
                </div>
              </div>
            </Panel>
          </div>
        )}

        {data && tab === "application" && (
          <div className="space-y-5">
            <Panel>
              <PanelHeader title={t("Application")} description={t("Next.js process runtime.")} actions={<Cpu size={16} className="text-[var(--muted)]" />} />
              <div>
                <Row label="Node.js" value={data.app.nodeVersion} />
                <Row label={t("Platform")} value={`${data.app.platform} · ${data.app.architecture}`} />
                <Row label="Environment" value={data.app.environment} />
                <Row label={t("Backup directory")} value={data.app.backupDirectory} />
              </div>
            </Panel>
            <Panel>
              <PanelHeader title={t("Security reminders")} description={t("This dashboard is a privileged tool. Treat it like a database console.")} />
              <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-3">
                {[
                  { icon: KeyRound, title: t("Protect sessions"), body: t("Set AUTH_SECRET before exposing the dashboard. The login cookie expires after 12 hours.") },
                  { icon: ShieldCheck, title: t("Restrict network access"), body: t("Terminate TLS in a reverse proxy and bind the app to localhost or a private network when possible.") },
                  { icon: Terminal, title: t("Use a dedicated role"), body: t("Prefer a role with only the privileges you need instead of the postgres superuser.") },
                ].map((item) => { const Icon = item.icon; return (<div key={item.title} className="rounded-xl border border-[var(--border)] bg-[var(--panel-2)] p-4"><Icon size={17} className="mb-3 text-[var(--accent)]" /><div className="text-xs font-medium text-[var(--fg-strong)]">{item.title}</div><p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">{item.body}</p></div>); })}
              </div>
              <div className="flex items-center gap-2 border-t border-[var(--border)] px-5 py-3 text-[10px] text-[var(--muted)]"><Lock size={12} />{t("Settings are read-only. Edit")} <code>.env.local</code> {t("and restart the server to change them.")}</div>
            </Panel>
          </div>
        )}

        {tab === "environment" && (
          <Panel>
            <PanelHeader
              title={t("Environment file")}
              description={env?.path ? `${t("Read from")} ${env.path}` : t("Configuration used by the dashboard server.")}
              actions={<div className="flex flex-wrap items-center gap-2">{env?.file && <Badge tone="neutral">{env.file}</Badge>}<button onClick={() => loadEnv(!env?.revealed)} disabled={envLoading || revealing || !env?.file} className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-2 text-[11px] text-[var(--text-2)] hover:bg-[var(--hover)] disabled:opacity-40">{env?.revealed ? <EyeOff size={12} /> : <Eye size={12} />}{revealing ? t("Loading...") : env?.revealed ? t("Hide values") : t("Show values")}</button><button onClick={() => loadEnv(env?.revealed ?? false)} disabled={envLoading || !env?.file} title={t("Reload environment file")} className="rounded-xl border border-[var(--border)] p-2 text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-40"><RefreshCw size={12} className={envLoading ? "animate-spin" : ""} /></button></div>}
            />
            {envError && <div className="p-5"><Alert tone="error">{envError}</Alert></div>}
            {!envLoading && !envError && !env?.file && <p className="p-5 text-xs text-[var(--muted)]">{t("No environment files were found in the server working directory.")}</p>}
            {env?.file && (
              <>
                {env.lines.some((line) => line.sensitive) && <div className="flex items-center gap-2 border-b border-[var(--border)] px-5 py-3 text-[10px] text-[var(--muted)]"><Lock size={12} />{t("Sensitive values are hidden until you choose Show values.")} {t("Anyone who can read this page can see them.")}</div>}
                <div className="overflow-x-auto bg-[var(--code-bg)] p-4 font-mono text-[11px] leading-6">
                  {env.lines.map((line, index) => {
                    if (line.type === "blank") return <div key={index}>&nbsp;</div>;
                    if (line.type === "comment" || line.type === "raw") return <div key={index} className="text-[var(--muted)]">{line.raw}</div>;
                    return <div key={index} className="whitespace-pre"><span className="text-[var(--accent)]">{line.key}</span><span className="text-[var(--muted)]">=</span><span className={line.masked ? "text-[var(--muted)]" : "text-[var(--text-2)]"}>{line.masked ? "••••••••••••" : line.value}</span></div>;
                  })}
                </div>
              </>
            )}
            <div className="flex items-center gap-2 border-t border-[var(--border)] px-5 py-3 text-[10px] text-[var(--muted)]"><FileCode size={12} />{t("Changes to the environment file require a server restart.")}</div>
          </Panel>
        )}

        {loading && !data && <div className="flex items-center justify-center gap-3 py-24 text-xs text-[var(--muted)]"><RefreshCw size={16} className="animate-spin" />{t("Loading settings...")}</div>}
      </div>
    </AppShell>
  );
}
