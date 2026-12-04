import "server-only";
import { createHash } from "node:crypto";
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";
import { getSession } from "@/lib/auth";
import { recordLog } from "@/lib/logger";
import type { SessionData } from "@/lib/session";

export type Queryable = {
  query<R extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<QueryResult<R>>;
};

const globalForPg = globalThis as unknown as {
  pgManagerPools?: Map<string, Pool>;
};

const pools = (globalForPg.pgManagerPools ??= new Map());

function poolConfig(session: SessionData, database: string, max: number) {
  return {
    host: session.host,
    port: session.port,
    user: session.user,
    password: session.password,
    database,
    max,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 30000,
    ssl:
      session.ssl === "require"
        ? { rejectUnauthorized: false }
        : undefined,
  };
}

function cacheKey(session: SessionData, database: string) {
  const passwordHash = createHash("sha256")
    .update(session.password)
    .digest("hex")
    .slice(0, 16);

  return [
    session.host,
    session.port,
    database,
    session.user,
    session.ssl,
    passwordHash,
  ].join("|");
}

export function createPool(
  session: SessionData,
  database: string,
  max = 2,
): Pool {
  return new Pool(poolConfig(session, database, max));
}

async function getSessionPool(database?: string, max = 10) {
  const session = await getSession();

  if (!session) {
    throw new Error("Not authenticated. Please log in again.");
  }

  const target = database || session.database;
  const key = `${cacheKey(session, target)}|${max}`;
  const existing = pools.get(key);

  if (existing) return existing;

  if (pools.size > 24) {
    const oldest = pools.keys().next().value;
    if (oldest) {
      const stale = pools.get(oldest);
      pools.delete(oldest);
      stale?.end().catch(() => undefined);
    }
  }

  const created = createPool(session, target, max);
  pools.set(key, created);

  return created;
}

async function currentPool() {
  return getSessionPool(undefined, 10);
}

function describeQuery(args: Parameters<Pool["query"]>) {
  const first: unknown = args[0];

  if (typeof first === "string") return first.slice(0, 240);
  if (first !== null && typeof first === "object" && "text" in first) {
    return String(first.text).slice(0, 240);
  }

  return "SQL query";
}

export const pool: Queryable & {
  connect(): Promise<PoolClient>;
} = {
  query: ((...args: Parameters<Pool["query"]>) =>
    currentPool()
      .then((instance) => instance.query(...args))
      .catch((error) => {
        recordLog(
          "error",
          "database",
          error instanceof Error ? error.message : "Database query failed.",
          describeQuery(args),
        );
        throw error;
      })) as Pool["query"],
  connect: () =>
    currentPool()
      .then((instance) => instance.connect())
      .catch((error) => {
        recordLog(
          "error",
          "database",
          error instanceof Error
            ? error.message
            : "Could not acquire a database connection.",
        );
        throw error;
      }),
};

export async function getSessionConnection() {
  const session = await getSession();

  if (!session) {
    throw new Error("Not authenticated. Please log in again.");
  }

  return session;
}

export async function getPoolStats() {
  try {
    const instance = await currentPool();

    return {
      total: instance.totalCount,
      idle: instance.idleCount,
      waiting: instance.waitingCount,
      max: 10,
    };
  } catch {
    return { total: 0, idle: 0, waiting: 0, max: 10 };
  }
}
