import "server-only";

export type LogLevel = "error" | "warning" | "info";

export type LogEntry = {
  id: string;
  level: LogLevel;
  source: string;
  message: string;
  detail?: string;
  createdAt: string;
};

type LogStore = {
  entries: LogEntry[];
};

const globalForLogs = globalThis as unknown as {
  pgManagerLogs?: LogStore;
};

const store = (globalForLogs.pgManagerLogs ??= { entries: [] });
const MAX_ENTRIES = 200;

export function recordLog(
  level: LogLevel,
  source: string,
  message: string,
  detail?: unknown,
) {
  const entry: LogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    level,
    source,
    message: message.slice(0, 500),
    detail:
      detail === undefined
        ? undefined
        : String(
            detail instanceof Error ? detail.message : detail,
          ).slice(0, 2000),
    createdAt: new Date().toISOString(),
  };

  store.entries.unshift(entry);

  if (store.entries.length > MAX_ENTRIES) {
    store.entries.length = MAX_ENTRIES;
  }

  if (level === "error") {
    console.error(`[${source}] ${entry.message}`, detail ?? "");
  }

  return entry;
}

export function getLogs(limit = 100) {
  return store.entries.slice(0, Math.max(1, Math.min(limit, MAX_ENTRIES)));
}

export function clearLogs() {
  store.entries.length = 0;
}

export function countRecentErrors(minutes = 30) {
  const cutoff = Date.now() - minutes * 60_000;

  return store.entries.filter(
    (entry) =>
      entry.level === "error" && new Date(entry.createdAt).getTime() >= cutoff,
  ).length;
}
