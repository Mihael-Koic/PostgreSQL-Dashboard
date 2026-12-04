
"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import AppShell from "@/components/app-shell";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  HardDrive,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

type DatabaseInfo = {
  name: string;
  size_bytes: string;
  size: string;
  allow_connections: boolean;
};

export default function DatabasesPage() {
  const { t } = useI18n();
  const [databases, setDatabases] = useState<DatabaseInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadDatabases = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    setError("");

    try {
      const response = await fetch("/api/databases", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || t("Could not load databases."));
      }

      setDatabases(data.databases);
    } catch (err) {
      setError(
        err instanceof Error ? t(err.message) : t("An unexpected error occurred."),
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    loadDatabases();
  }, [loadDatabases]);

  const filteredDatabases = useMemo(() => {
    return databases.filter((database) =>
      database.name.toLowerCase().includes(search.toLowerCase()),
    );
  }, [databases, search]);

  const totalSize = useMemo(() => {
    return databases.reduce(
      (total, database) => total + Number(database.size_bytes || 0),
      0,
    );
  }, [databases]);

  function formatBytes(bytes: number) {
    if (!bytes) return "0 B";

    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.min(
      Math.floor(Math.log(bytes) / Math.log(1024)),
      units.length - 1,
    );

    return `${(bytes / Math.pow(1024, index)).toFixed(2)} ${units[index]}`;
  }

  async function createDatabase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = newName.trim();
    if (!name) return;

    setCreating(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/databases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || t("Could not create database."));
      }

      setMessage(data.message);
      setNewName("");
      setShowCreate(false);
      await loadDatabases();
    } catch (err) {
      setError(
        err instanceof Error ? t(err.message) : t("An unexpected error occurred."),
      );
    } finally {
      setCreating(false);
    }
  }

  async function deleteDatabase(name: string) {
    const confirmed = window.confirm(
      t('Delete database "{name}"?\n\nAll data in this database will be permanently lost.', { name }),
    );

    if (!confirmed) return;

    setDeleting(name);
    setError("");
    setMessage("");

    try {
      const response = await fetch("/api/databases", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || t("Could not delete database."));
      }

      setMessage(data.message);
      await loadDatabases();
    } catch (err) {
      setError(
        err instanceof Error ? t(err.message) : t("An unexpected error occurred."),
      );
    } finally {
      setDeleting(null);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {t("Databases")}
            </h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t("View and manage PostgreSQL databases.")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => loadDatabases(true)}
              disabled={loading || refreshing}
              className="flex items-center justify-center gap-2 rounded-md border border-[var(--border-4)] px-3 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--panel-2)] disabled:opacity-50"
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
                setShowCreate(true);
              }}
              className="flex items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)]"
            >
              <Plus size={15} />
              {t("Create database")}
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
            <button
              onClick={() => setError("")}
              className="ml-auto"
              aria-label={t("Close error")}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {message && (
          <div className="mb-5 flex items-center gap-3 rounded-lg border border-[var(--accent)]/20 bg-[var(--accent)]/10 p-4 text-sm text-[var(--accent)]">
            <CheckCircle2 size={18} />
            <span>{message}</span>
            <button
              onClick={() => setMessage("")}
              className="ml-auto"
              aria-label={t("Close notification")}
            >
              <X size={16} />
            </button>
          </div>
        )}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs text-[var(--muted)]">{t("Total databases")}</span>
              <Database size={18} className="text-[var(--accent)]" />
            </div>
            <div className="text-2xl font-semibold tabular-nums">
              {loading ? "..." : databases.length}
            </div>
            <p className="mt-1 text-xs text-[var(--muted-3)]">
              {t("Databases on this PostgreSQL server")}
            </p>
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--panel)] p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs text-[var(--muted)]">{t("Total storage")}</span>
              <HardDrive size={18} className="text-[var(--accent)]" />
            </div>
            <div className="text-2xl font-semibold tabular-nums">
              {loading ? "..." : formatBytes(totalSize)}
            </div>
            <p className="mt-1 text-xs text-[var(--muted-3)]">
              {t("Combined database size")}
            </p>
          </div>
        </div>

        <section className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--panel)]">
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold">{t("All databases")}</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t("List of databases on the connected PostgreSQL server.")}
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-3)]"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("Search databases...")}
                className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] py-2.5 pl-9 pr-3 text-xs text-[var(--fg-strong)] outline-none placeholder:text-[var(--muted-3)] focus:border-[var(--accent)]/60"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="bg-[var(--row)] text-[var(--muted)]">
                <tr>
                  <th className="px-5 py-4 font-medium">{t("Database name")}</th>
                  <th className="px-5 py-4 font-medium">{t("Size")}</th>
                  <th className="px-5 py-4 font-medium">{t("Connections")}</th>
                  <th className="px-5 py-4 text-right font-medium">{t("Actions")}</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--border-3)]">
                {loading && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-12 text-center text-[var(--muted)]"
                    >
                      {t("Loading databases...")}
                    </td>
                  </tr>
                )}

                {!loading &&
                  filteredDatabases.map((database) => (
                    <tr
                      key={database.name}
                      className="transition hover:bg-[var(--panel-2)]"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--accent)]/10">
                            <Database size={17} className="text-[var(--accent)]" />
                          </div>
                          <div>
                            <div className="font-medium text-[var(--fg-strong)]">
                              {database.name}
                            </div>
                            <div className="mt-1 text-[10px] text-[var(--muted-3)]">
                              {t("PostgreSQL database")}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-[var(--text-2)]">
                        {database.size || formatBytes(Number(database.size_bytes))}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-2 ${
                            database.allow_connections
                              ? "text-[var(--accent)]"
                              : "text-[var(--muted)]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              database.allow_connections
                                ? "bg-[var(--accent)]"
                                : "bg-[var(--muted-3)]"
                            }`}
                          />
                          {database.allow_connections ? t("Allowed") : t("Disabled")}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => deleteDatabase(database.name)}
                          disabled={
                            deleting === database.name ||
                            ["postgres", "template0", "template1"].includes(
                              database.name,
                            )
                          }
                          title={
                            ["postgres", "template0", "template1"].includes(
                              database.name,
                            )
                              ? t("System database")
                              : t("Delete database")
                          }
                          className="inline-flex items-center gap-2 rounded-md border border-red-500/20 px-3 py-2 text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Trash2 size={13} />
                          {deleting === database.name
                            ? t("Deleting...")
                            : t("Delete")}
                        </button>
                      </td>
                    </tr>
                  ))}

                {!loading && filteredDatabases.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-5 py-12 text-center text-[var(--muted)]"
                    >
                      {search
                        ? t("No databases match your search.")
                        : t("No databases found.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-[var(--border)] px-5 py-3 text-[11px] text-[var(--muted-3)]">
            {t("Showing {filtered} of {total} databases", { filtered: filteredDatabases.length, total: databases.length })}
          </div>
        </section>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay)] p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--border-2)] bg-[var(--panel)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] p-5">
              <div>
                <h2 className="text-base font-semibold">{t("Create database")}</h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {t("Create a new PostgreSQL database.")}
                </p>
              </div>
              <button
                onClick={() => setShowCreate(false)}
                disabled={creating}
                className="text-[var(--muted)] transition hover:text-[var(--fg-strong)]"
                aria-label={t("Close dialog")}
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={createDatabase} className="p-5">
              <label
                htmlFor="database-name"
                className="mb-2 block text-xs font-medium text-[var(--text-2)]"
              >
                {t("Database name")}
              </label>
              <input
                id="database-name"
                autoFocus
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="my_new_database"
                maxLength={63}
                required
                className="w-full rounded-md border border-[var(--border-2)] bg-[var(--bg)] px-3 py-3 text-sm text-[var(--fg-strong)] outline-none placeholder:text-[var(--muted-3)] focus:border-[var(--accent)]/60"
              />
              <p className="mt-2 text-[11px] text-[var(--muted-3)]">
                {t("Use letters, numbers, _ or -. The name must start with a letter or underscore.")}
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  disabled={creating}
                  className="rounded-md border border-[var(--border-2)] px-4 py-2.5 text-xs text-[var(--text-2)] transition hover:bg-[var(--hover)]"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={creating || !newName.trim()}
                  className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  <Plus size={14} />
                  {creating ? t("Creating...") : t("Create database")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
