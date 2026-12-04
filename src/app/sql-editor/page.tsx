"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  History,
  Play,
  RefreshCw,
  Rows3,
  Table2,
  Trash2,
} from "lucide-react";
import AppShell from "@/components/app-shell";
import {
  Alert,
  EmptyState,
  PageHeader,
  Panel,
  PanelHeader,
} from "@/components/ui";
import { downloadTextFile, toCsvValue } from "@/lib/format";

type DatabaseInfo = {
  name: string;
};

type QueryColumn = {
  name: string;
  dataTypeID: number;
};

type QueryResult = {
  command: string;
  rowCount: number | null;
  columns: QueryColumn[];
  rows: Record<string, unknown>[];
  truncated: boolean;
};

type SqlResponse = {
  success: boolean;
  database: string;
  results: QueryResult[];
  executionTime: number;
  error?: string;
};

type HistoryItem = {
  sql: string;
  database: string;
  ranAt: string;
  duration: number | null;
  ok: boolean;
};

const HISTORY_KEY = "postgres-manager:sql-history";

const templates = [
  {
    name: "List tables",
    sql: `SELECT table_schema, table_name, table_type\nFROM information_schema.tables\nWHERE table_schema NOT IN ('pg_catalog', 'information_schema')\nORDER BY table_schema, table_name;`,
  },
  {
    name: "Table sizes",
    sql: `SELECT\n  schemaname AS schema,\n  relname AS table,\n  pg_size_pretty(pg_total_relation_size(relid)) AS total_size,\n  n_live_tup AS estimated_rows\nFROM pg_stat_user_tables\nORDER BY pg_total_relation_size(relid) DESC;`,
  },
  {
    name: "Active queries",
    sql: `SELECT pid, usename, state, query_start, left(query, 200) AS query\nFROM pg_stat_activity\nWHERE state <> 'idle'\nORDER BY query_start;`,
  },
];

function formatCell(value: unknown) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "object") return JSON.stringify(value);

  return String(value);
}

export default function SqlEditorPage() {
  const [databases, setDatabases] = useState<DatabaseInfo[]>([]);
  const [database, setDatabase] = useState("postgres");
  const [sql, setSql] = useState("SELECT version();");
  const [running, setRunning] = useState(false);
  const [loadingDatabases, setLoadingDatabases] = useState(true);

  const [response, setResponse] = useState<SqlResponse | null>(null);
  const [activeResult, setActiveResult] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const loadDatabases = useCallback(async () => {
    setLoadingDatabases(true);

    try {
      const result = await fetch("/api/databases", { cache: "no-store" }).then(
        (res) => res.json(),
      );

      if (!result.success) {
        throw new Error(result.error || "Could not load databases.");
      }

      const list: DatabaseInfo[] = result.databases || [];
      setDatabases(list);
      setDatabase((current) => {
        if (list.some((item) => item.name === current)) return current;

        return (
          list.find((item) => item.name === "postgres")?.name ??
          list[0]?.name ??
          "postgres"
        );
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load databases.",
      );
    } finally {
      setLoadingDatabases(false);
    }
  }, []);

  useEffect(() => {
    loadDatabases();
  }, [loadDatabases]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(HISTORY_KEY);

      if (stored) {
        setHistory(JSON.parse(stored) as HistoryItem[]);
      }
    } catch {
      // Ignore malformed local history.
    }
  }, []);

  function persistHistory(items: HistoryItem[]) {
    setHistory(items);

    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
    } catch {
      // Storage may be unavailable; history is a convenience only.
    }
  }

  function rememberQuery(item: Omit<HistoryItem, "ranAt">) {
    const next = [
      { ...item, ranAt: new Date().toISOString() },
      ...history.filter(
        (existing) =>
          !(existing.sql === item.sql && existing.database === item.database),
      ),
    ].slice(0, 20);

    persistHistory(next);
  }

  async function runQuery(query = sql) {
    const trimmed = query.trim();

    if (!trimmed || running) return;

    setRunning(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ database, sql: trimmed }),
      });

      const result = (await res.json()) as SqlResponse;

      if (!res.ok || !result.success) {
        throw new Error(result.error || "SQL execution failed.");
      }

      setResponse(result);
      setActiveResult(0);
      setMessage(
        `Query executed in ${result.executionTime} ms · ${result.results.reduce(
          (total, item) => total + (item.rowCount ?? 0),
          0,
        )} rows affected/returned`,
      );
      rememberQuery({
        sql: trimmed,
        database,
        duration: result.executionTime,
        ok: true,
      });
    } catch (err) {
      setResponse(null);
      setError(err instanceof Error ? err.message : "SQL execution failed.");
      rememberQuery({
        sql: trimmed,
        database,
        duration: null,
        ok: false,
      });
    } finally {
      setRunning(false);
    }
  }

  const currentResult = response?.results[activeResult] ?? null;

  const resultRowCount = useMemo(
    () =>
      response?.results.reduce(
        (total, item) => total + (item.rowCount ?? 0),
        0,
      ) ?? 0,
    [response],
  );

  function exportResult() {
    if (!currentResult || !currentResult.columns.length) return;

    const headers = currentResult.columns.map((column) => column.name);

    const csv = [
      headers.map(toCsvValue).join(","),
      ...currentResult.rows.map((row) =>
        headers.map((header) => toCsvValue(row[header])).join(","),
      ),
    ].join("\n");

    downloadTextFile(
      `query-result-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`,
      "\uFEFF" + csv,
      "text/csv;charset=utf-8",
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
        <PageHeader
          title="SQL Editor"
          description="Write and execute SQL directly against any database on this server."
          actions={
            <>
              <select
                value={database}
                onChange={(event) => setDatabase(event.target.value)}
                disabled={loadingDatabases || running}
                className="rounded-md border border-[var(--border-4)] bg-[var(--panel)] px-3 py-2.5 text-xs text-[var(--fg-strong)] outline-none focus:border-[var(--accent)]/60 disabled:opacity-50"
              >
                {databases.length === 0 && (
                  <option value={database}>{database}</option>
                )}
                {databases.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>

              <button
                onClick={() => runQuery()}
                disabled={running || !sql.trim()}
                className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
              >
                <RefreshCw
                  size={14}
                  className={running ? "animate-spin" : "hidden"}
                />
                <Play size={14} className={running ? "hidden" : ""} />
                {running ? "Running..." : "Run query"}
              </button>
            </>
          }
        />

        {error && (
          <Alert tone="error" onClose={() => setError("")}>
            <div className="font-medium">Query failed</div>
            <p className="mt-1 whitespace-pre-wrap break-words">{error}</p>
          </Alert>
        )}

        {message && !error && (
          <Alert tone="success" onClose={() => setMessage("")}>
            {message}
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <Panel className="xl:col-span-2">
            <PanelHeader
              title="Query"
              description={`Connected to ${database} · Cmd/Ctrl + Enter to run`}
              actions={
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSql("")}
                    disabled={running}
                    className="flex items-center gap-1.5 rounded-md border border-[var(--border-2)] px-2.5 py-2 text-[11px] text-[var(--muted)] hover:bg-[var(--hover)] disabled:opacity-40"
                  >
                    <Trash2 size={12} />
                    Clear
                  </button>
                </div>
              }
            />

            <div className="p-4">
              <textarea
                value={sql}
                onChange={(event) => setSql(event.target.value)}
                onKeyDown={(event) => {
                  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                    event.preventDefault();
                    runQuery();
                  }
                }}
                spellCheck={false}
                placeholder="SELECT * FROM ..."
                className="h-[280px] w-full resize-y rounded-md border border-[var(--border-2)] bg-[var(--code-bg)] p-4 font-mono text-[13px] leading-6 text-[var(--fg)] outline-none placeholder:text-[var(--muted-3)] focus:border-[var(--accent)]/60"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted-3)]">
                <span>{sql.length} characters · {sql.split("\n").length} lines</span>
                <span className="flex items-center gap-1.5">
                  <Clock size={12} />
                  Statement timeout: 15s
                </span>
              </div>
            </div>

            <div className="border-t border-[var(--border)] p-4">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-3)]">
                Templates
              </div>

              <div className="flex flex-wrap gap-2">
                {templates.map((template) => (
                  <button
                    key={template.name}
                    onClick={() => setSql(template.sql)}
                    className="rounded-md border border-[var(--border-2)] px-3 py-1.5 text-[11px] text-[var(--text-2)] transition hover:border-[var(--accent)]/50 hover:text-[var(--accent)]"
                  >
                    {template.name}
                  </button>
                ))}
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              title="History"
              description="Recent queries on this device"
              actions={
                history.length > 0 ? (
                  <button
                    onClick={() => persistHistory([])}
                    className="text-[11px] text-[var(--muted)] hover:text-red-400"
                  >
                    Clear
                  </button>
                ) : undefined
              }
            />

            <div className="max-h-[420px] overflow-y-auto">
              {history.map((item, index) => (
                <button
                  key={`${item.ranAt}-${index}`}
                  onClick={() => {
                    setSql(item.sql);
                    setDatabase(item.database);
                  }}
                  className="block w-full border-b border-[var(--border-5)] px-4 py-3 text-left transition hover:bg-[var(--panel-2)]"
                >
                  <div className="flex items-center gap-2 text-[10px] text-[var(--muted-3)]">
                    {item.ok ? (
                      <CheckCircle2 size={11} className="text-[var(--accent)]" />
                    ) : (
                      <AlertCircle size={11} className="text-red-400" />
                    )}
                    <span>{item.database}</span>
                    <span>·</span>
                    <span>{new Date(item.ranAt).toLocaleTimeString()}</span>
                    {item.duration !== null && <span>· {item.duration} ms</span>}
                  </div>
                  <p className="mt-1.5 line-clamp-2 font-mono text-[11px] leading-5 text-[var(--text-2)]">
                    {item.sql}
                  </p>
                </button>
              ))}

              {history.length === 0 && (
                <EmptyState
                  icon={History}
                  title="No history yet"
                  description="Executed queries are stored locally in this browser."
                />
              )}
            </div>
          </Panel>
        </div>

        <Panel className="mt-5">
          <PanelHeader
            title="Results"
            description={
              response
                ? `${resultRowCount} rows · ${response.executionTime} ms`
                : "Run a query to see results"
            }
            actions={
              currentResult && currentResult.columns.length > 0 ? (
                <button
                  onClick={exportResult}
                  className="flex items-center gap-1.5 rounded-md border border-[var(--border-2)] px-3 py-2 text-[11px] text-[var(--text-2)] hover:bg-[var(--hover)]"
                >
                  <Download size={12} />
                  Export CSV
                </button>
              ) : undefined
            }
          />

          {!response && !running && (
            <EmptyState
              icon={Table2}
              title="No query results"
              description="Write a query above and press Run, or pick one of the templates."
            />
          )}

          {running && (
            <div className="flex items-center justify-center gap-3 px-5 py-16 text-xs text-[var(--muted)]">
              <RefreshCw size={16} className="animate-spin" />
              Executing query...
            </div>
          )}

          {response && !running && (
            <>
              <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)] px-3 py-2">
                {response.results.map((result, index) => (
                  <button
                    key={index}
                    onClick={() => setActiveResult(index)}
                    className={`flex items-center gap-2 rounded px-3 py-1.5 text-[11px] transition ${
                      activeResult === index
                        ? "bg-[var(--accent-muted)] text-[var(--accent-soft)]"
                        : "text-[var(--muted)] hover:bg-[var(--hover)]"
                    }`}
                  >
                    <span className="font-mono">{result.command || "QUERY"}</span>
                    <span className="text-[10px] opacity-70">
                      {result.rowCount ?? 0} rows
                    </span>
                  </button>
                ))}
              </div>

              {currentResult?.truncated && (
                <div className="border-b border-amber-500/20 bg-amber-500/10 px-5 py-2 text-[11px] text-amber-300">
                  Result truncated to the first 500 rows. Limit your query for
                  the full data set.
                </div>
              )}

              <div className="max-h-[520px] overflow-auto">
                {currentResult && currentResult.columns.length > 0 ? (
                  <table className="w-full min-w-max text-left text-xs">
                    <thead className="sticky top-0 bg-[var(--panel-2)] text-[var(--muted)]">
                      <tr>
                        <th className="w-12 border-b border-[var(--border-2)] px-3 py-3 text-[10px]">
                          #
                        </th>
                        {currentResult.columns.map((column) => (
                          <th
                            key={column.name}
                            className="border-b border-[var(--border-2)] px-4 py-3 font-medium"
                          >
                            {column.name}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[var(--border-3)]">
                      {currentResult.rows.map((row, rowIndex) => (
                        <tr key={rowIndex} className="hover:bg-[var(--panel-2)]">
                          <td className="px-3 py-2.5 text-[10px] text-[var(--muted-3)]">
                            {rowIndex + 1}
                          </td>
                          {currentResult.columns.map((column) => (
                            <td
                              key={column.name}
                              className={`max-w-[360px] truncate px-4 py-2.5 ${
                                row[column.name] === null
                                  ? "italic text-[var(--muted-3)]"
                                  : "text-[var(--text-2)]"
                              }`}
                              title={formatCell(row[column.name])}
                            >
                              {formatCell(row[column.name])}
                            </td>
                          ))}
                        </tr>
                      ))}

                      {currentResult.rows.length === 0 && (
                        <tr>
                          <td
                            colSpan={currentResult.columns.length + 1}
                            className="px-5 py-12 text-center text-[var(--muted)]"
                          >
                            Command completed successfully with no returned
                            rows.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex items-center justify-center gap-2 px-5 py-12 text-xs text-[var(--accent)]">
                    <CheckCircle2 size={16} />
                    {currentResult?.command || "Command"} completed successfully
                    {currentResult?.rowCount !== null
                      ? ` · ${currentResult?.rowCount ?? 0} rows affected`
                      : ""}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-4 py-2.5 text-[10px] text-[var(--muted-3)]">
                <span className="flex items-center gap-1.5">
                  <Rows3 size={11} />
                  {currentResult?.rowCount ?? 0} rows
                </span>
                <span className="flex items-center gap-1.5">
                  <Database size={11} />
                  {response.database}
                </span>
              </div>
            </>
          )}
        </Panel>
      </div>
    </AppShell>
  );
}
