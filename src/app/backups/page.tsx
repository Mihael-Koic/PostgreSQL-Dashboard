"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CircleHelp,
  Database,
  Download,
  FileArchive,
  HardDrive,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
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
import { formatBytes, formatDateTime, formatRelativeTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

type BackupFile = {
  name: string;
  size: number;
  createdAt: string;
  modifiedAt: string;
};

type BackupsResponse = {
  success: boolean;
  directory: string;
  files: BackupFile[];
  totalSize: number;
  binaries: {
    pgDump: string | null;
    psql: string | null;
  };
  error?: string;
};

type DatabaseInfo = {
  name: string;
};

export default function BackupsPage() {
  const { locale, t } = useI18n();
  const [data, setData] = useState<BackupsResponse | null>(null);
  const [databases, setDatabases] = useState<DatabaseInfo[]>([]);
  const [selectedDatabase, setSelectedDatabase] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [restoreFile, setRestoreFile] = useState<BackupFile | null>(null);
  const [targetDatabase, setTargetDatabase] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);

  const loadBackups = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch("/api/backups", { cache: "no-store" });
      const result = (await response.json()) as BackupsResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not load backups."));
      }

      setData(result);
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not load backups."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  const loadDatabases = useCallback(async () => {
    try {
      const response = await fetch("/api/databases", { cache: "no-store" });
      const result = await response.json();

      if (!response.ok || !result.success) return;

      const list: DatabaseInfo[] = result.databases || [];
      setDatabases(list);
      setSelectedDatabase((current) => {
        if (list.some((item) => item.name === current)) return current;

        return list.find((item) => item.name === "postgres")?.name ?? list[0]?.name ?? "";
      });
    } catch {
      // The backups list still works without the database picker.
    }
  }, []);

  useEffect(() => {
    loadBackups();
    loadDatabases();
  }, [loadBackups, loadDatabases]);

  const canCreate = Boolean(data?.binaries.pgDump);
  const canRestore = Boolean(data?.binaries.psql);
  const toolsReady = canCreate && canRestore;

  const stats = useMemo(
    () => ({
      files: data?.files.length ?? 0,
      totalSize: data?.totalSize ?? 0,
      latest: data?.files[0] ?? null,
    }),
    [data],
  );

  async function createBackup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedDatabase) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          database: selectedDatabase,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not create backup."));
      }

      setMessage(t(result.message || "Backup created."));
      await loadBackups();
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not create backup."));
    } finally {
      setBusy(false);
    }
  }

  async function deleteBackup(file: BackupFile) {
    const confirmed = window.confirm(
      t('Delete backup "{name}"?\n\nThis removes the file from disk and cannot be undone.', { name: file.name }),
    );

    if (!confirmed) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", file: file.name }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not delete backup."));
      }

      setMessage(t(result.message || "Backup deleted."));
      await loadBackups();
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not delete backup."));
    } finally {
      setBusy(false);
    }
  }

  function openRestore(file: BackupFile) {
    const base = file.name.replace(/\.sql$/i, "").replace(/[^a-zA-Z0-9_]/g, "_");
    setRestoreFile(file);
    setTargetDatabase(`${base}_restore`.slice(0, 60));
    setError("");
    setMessage("");
  }

  async function restoreBackup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!restoreFile || !targetDatabase.trim()) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "restore",
          file: restoreFile.name,
          targetDatabase: targetDatabase.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || t("Could not restore backup."));
      }

      setMessage(t(result.message || "Backup restored."));
      setRestoreFile(null);
      await Promise.all([loadBackups(), loadDatabases()]);
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t("Could not restore backup."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
        <PageHeader
          title={t("Backups")}
          description={t("Create plain-SQL dumps with pg_dump and restore them into a new database.")}
          actions={
            <>
              <button
                onClick={() => setHelpOpen(true)}
                className="inline-flex items-center gap-2 rounded-md border border-[var(--border-4)] px-3 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--panel-2)]"
              >
                <CircleHelp size={14} />
                {t("Backup guide")}
              </button>
              <button
                onClick={() => loadBackups(true)}
                disabled={loading || refreshing}
                className="flex items-center gap-2 rounded-md border border-[var(--border-4)] px-3 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--panel-2)] disabled:opacity-50"
              >
                <RefreshCw
                  size={14}
                  className={refreshing ? "animate-spin" : ""}
                />
                {t("Refresh")}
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

        {data && !toolsReady && (
          <Alert tone="warning">
            <strong>{t("PostgreSQL client tools are missing.")}</strong>{" "}
            {!canCreate && (
              <>
                <code className="font-mono">pg_dump</code> is needed to create
                {t("is needed to create backups.")}{" "}
              </>
            )}
            {!canRestore && (
              <>
                <code className="font-mono">psql</code> {t("is needed to restore them.")}{" "}
              </>
            )}
            {t("Install the client tools or set")}{" "}
            <code className="font-mono">PG_DUMP_PATH</code> and{" "}
            <code className="font-mono">PSQL_PATH</code> in{" "}
            <code className="font-mono">.env.local</code>.
          </Alert>
        )}

        {data && !loading && toolsReady && stats.files === 0 && (
          <Alert tone="warning">
            <strong>{t("No database backup is stored yet.")}</strong>{" "}
            {t("Create your first backup, keep an encrypted copy away from this server, and test a restore.")}
            <button
              onClick={() => setHelpOpen(true)}
              className="ml-1 inline-flex items-center gap-1 font-semibold underline underline-offset-2"
            >
              <CircleHelp size={13} />
              {t("How to set it up")}
            </button>
          </Alert>
        )}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("Backup files")}
            value={loading ? "..." : stats.files}
            detail={t("SQL dumps in the backup folder")}
            icon={FileArchive}
          />
          <StatCard
            label={t("Total size")}
            value={loading ? "..." : formatBytes(stats.totalSize)}
            detail={t("On local disk")}
            icon={HardDrive}
          />
          <StatCard
            label={t("Latest backup")}
            value={
              loading
                ? "..."
                : stats.latest
                  ? formatRelativeTime(stats.latest.modifiedAt, locale)
                  : "—"
            }
            detail={stats.latest?.name ?? t("No backups yet")}
            icon={RotateCcw}
          />
          <StatCard
            label={t("Client tools")}
            value={
              loading
                ? "..."
                : toolsReady
                  ? t("Ready")
                  : canCreate || canRestore
                    ? t("Partial")
                    : t("Missing")
            }
            detail={`${canCreate ? "pg_dump" : t("no pg_dump")} · ${
              canRestore ? "psql" : t("no psql")
            }`}
            icon={Database}
            accent={toolsReady ? "text-[var(--accent)]" : "text-amber-400"}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <Panel className="xl:col-span-2">
            <PanelHeader
              title={t("Stored backups")}
              description={data?.directory ?? t("Backup directory")}
              actions={
                <Badge tone={canCreate ? "green" : "amber"}>
                  {canCreate ? t("pg_dump ready") : t("pg_dump missing")}
                </Badge>
              }
            />

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="bg-[var(--row)] text-[var(--muted)]">
                  <tr>
                    <th className="px-5 py-4 font-medium">{t("File")}</th>
                    <th className="px-5 py-4 font-medium">{t("Size")}</th>
                    <th className="px-5 py-4 font-medium">{t("Created")}</th>
                    <th className="px-5 py-4 text-right font-medium">{t("Actions")}</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[var(--border-3)]">
                  {loading && <TableSkeleton rows={4} columns={4} />}

                  {!loading &&
                    data?.files.map((file) => (
                      <tr
                        key={file.name}
                        className="transition hover:bg-[var(--panel-2)]"
                      >
                        <td className="max-w-[320px] px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--accent)]/10">
                              <FileArchive
                                size={16}
                                className="text-[var(--accent)]"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate font-mono text-[11px] text-[var(--fg-strong)]">
                                {file.name}
                              </div>
                              <div className="mt-0.5 text-[10px] text-[var(--muted-3)]">
                                {formatDateTime(file.modifiedAt, locale)}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-[var(--text-2)]">
                          {formatBytes(file.size)}
                        </td>

                        <td className="px-5 py-4 text-[var(--muted-2)]">
                          {formatRelativeTime(file.createdAt, locale)}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <a
                              href={`/api/backups/${encodeURIComponent(file.name)}`}
                              className="rounded-md border border-[var(--border-2)] p-2 text-[var(--text-2)] transition hover:bg-[var(--hover)]"
                              title={t("Download backup")}
                            >
                              <Download size={13} />
                            </a>

                            <button
                              onClick={() => openRestore(file)}
                              disabled={busy || !canRestore}
                              className="rounded-md border border-[var(--border-2)] px-2.5 py-1.5 text-[10px] text-[var(--text-2)] transition hover:bg-[var(--hover)] disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              {t("Restore")}
                            </button>

                            <button
                              onClick={() => deleteBackup(file)}
                              disabled={busy}
                              className="rounded-md border border-red-500/20 px-2.5 py-1.5 text-[10px] text-red-400 transition hover:bg-red-500/10 disabled:opacity-30"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                  {!loading && !data?.files.length && (
                    <tr>
                      <td colSpan={4}>
                        <EmptyState
                          icon={FileArchive}
                          title={t("No backups yet")}
                          description={t("Create your first backup using the form on the right.")}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className="space-y-5">
            <Panel>
              <PanelHeader
                title={t("Create backup")}
                description={t("Runs pg_dump with --no-owner and --no-privileges.")}
              />

              <form onSubmit={createBackup} className="space-y-4 p-5">
                <div>
                  <label className="mb-2 block text-xs font-medium text-[var(--text-2)]">
                    {t("Database")}
                  </label>
                  <select
                    value={selectedDatabase}
                    onChange={(event) => setSelectedDatabase(event.target.value)}
                    required
                    className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 text-xs text-[var(--fg-strong)] outline-none focus:border-[var(--accent)]/60"
                  >
                    {databases.length === 0 && (
                      <option value="">{t("No databases found")}</option>
                    )}
                    {databases.map((database) => (
                      <option key={database.name} value={database.name}>
                        {database.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={busy || !selectedDatabase || !canCreate}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)] disabled:opacity-40"
                >
                  {busy ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <Plus size={14} />
                  )}
                  {busy ? t("Working...") : t("Create backup")}
                </button>

                <p className="text-[10px] leading-relaxed text-[var(--muted-3)]">
                  {t("Dumps are written to")}{" "}
                  <code className="font-mono">
                    {data?.directory ?? "backups/"}
                  </code>
                  {t(". Large databases may take a while; the request times out after 10 minutes.")}
                </p>
              </form>
            </Panel>

            <Panel>
              <PanelHeader
                title={t("Restore safety")}
                description={t("Restores are non-destructive.")}
              />

              <div className="space-y-3 p-5 text-[11px] leading-relaxed text-[var(--muted)]">
                <p className="flex gap-2">
                  <CheckCircle2
                    size={14}
                    className="mt-0.5 shrink-0 text-[var(--accent)]"
                  />
                  {t("A restore always creates a new database. Existing databases are never overwritten.")}
                </p>
                <p className="flex gap-2">
                  <AlertTriangle
                    size={14}
                    className="mt-0.5 shrink-0 text-amber-400"
                  />
                  {t("If psql fails, the new database is dropped again so no partial restore is left behind.")}
                </p>
              </div>
            </Panel>
          </div>
        </div>
      </div>

      {restoreFile && (
        <Modal
          title={t("Restore backup")}
          description={t("Restore {name} into a brand-new database.", { name: restoreFile.name })}
          onClose={() => !busy && setRestoreFile(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setRestoreFile(null)}
                disabled={busy}
                className="rounded-md border border-[var(--border-2)] px-4 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--hover)] disabled:opacity-50"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                form="restore-form"
                disabled={busy || !targetDatabase.trim()}
                className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                {busy ? (
                  <RefreshCw size={14} className="animate-spin" />
                ) : (
                  <RotateCcw size={14} />
                )}
                {busy ? t("Restoring...") : t("Restore")}
              </button>
            </>
          }
        >
          <form id="restore-form" onSubmit={restoreBackup} className="space-y-4">
            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-2)]">
                {t("New database name")}
              </label>
              <input
                autoFocus
                value={targetDatabase}
                onChange={(event) => setTargetDatabase(event.target.value)}
                pattern="[a-zA-Z_][a-zA-Z0-9_\-]{0,62}"
                maxLength={63}
                required
                className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-2.5 font-mono text-xs outline-none focus:border-[var(--accent)]/60"
              />
              <p className="mt-1 text-[10px] text-[var(--muted-3)]">
                {t("Must not already exist. Letters, numbers, underscores and dashes only.")}
              </p>
            </div>
          </form>
        </Modal>
      )}
      {helpOpen && (
        <Modal
          title={t("How to configure database backups")}
          description={t("The backup runs on the machine hosting this dashboard, not inside PostgreSQL.")}
          onClose={() => setHelpOpen(false)}
          maxWidth="max-w-3xl"
        >
          <div className="space-y-5 text-xs leading-5 text-[var(--text-2)]">
            <section>
              <h3 className="mb-2 font-semibold">{t("1. Install PostgreSQL client tools")}</h3>
              <p>{t("Install pg_dump and psql on the dashboard server. Use a client version that supports the PostgreSQL server version.")}</p>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px]">{`# Debian / Ubuntu
sudo apt install postgresql-client

# macOS (Homebrew)
brew install libpq

# Windows
Install PostgreSQL Command Line Tools, then add its bin folder to PATH.`}</pre>
            </section>
            <section>
              <h3 className="mb-2 font-semibold">{t("2. Configure custom executable paths if needed")}</h3>
              <p>{t("Create or edit .env.local in the dashboard project root, add absolute paths, then restart the dashboard process.")}</p>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px]">{`PG_DUMP_PATH=/absolute/path/to/pg_dump
PSQL_PATH=/absolute/path/to/psql`}</pre>
            </section>
            <section>
              <h3 className="mb-2 font-semibold">{t("3. Create and verify a backup")}</h3>
              <p>{t("Choose a database and select Create backup. Download or copy the generated SQL file, restore it into a separate test database, and verify that the application can read the restored data.")}</p>
            </section>
            <section>
              <h3 className="mb-2 font-semibold">{t("4. Protect backup copies")}</h3>
              <p>{t("Backups are plain SQL files on local disk. Encrypt them, restrict file permissions, copy them to separate off-site storage, define retention, and schedule recurring backups with your operating system or hosting provider.")}</p>
            </section>
            <p className="rounded-md border border-amber-500/20 bg-amber-500/5 p-3 text-[var(--muted)]">
              {t("A file on the same server is not disaster protection. Do not put database passwords in backup files or commit backups to Git.")}
            </p>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
