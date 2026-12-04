import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { errorMessage } from "@/lib/pg-utils";
import { clearLogs, getLogs, recordLog } from "@/lib/logger";
import { getRuntimeMetrics } from "@/lib/runtime-metrics";

export type ActivityRow = {
  pid: number;
  user_name: string | null;
  database_name: string | null;
  state: string | null;
  query: string;
  duration_seconds: number | null;
  wait_event: string | null;
  blocked_by: number[];
  is_long_running: boolean;
};

export async function GET(request: NextRequest) {
  const limit = Number(request.nextUrl.searchParams.get("limit") || 100);
  const entries = getLogs(Number.isFinite(limit) ? limit : 100);

  try {
    const [activity, database, runtime] = await Promise.all([
      pool.query<ActivityRow>(`
        SELECT
          pid,
          usename AS user_name,
          datname AS database_name,
          state,
          left(query, 500) AS query,
          EXTRACT(EPOCH FROM (now() - query_start))::int AS duration_seconds,
          wait_event,
          pg_blocking_pids(pid) AS blocked_by,
          (state = 'active' AND now() - query_start > interval '30 seconds') AS is_long_running
        FROM pg_stat_activity
        WHERE pid <> pg_backend_pid()
          AND state <> 'idle'
        ORDER BY
          (state = 'active' AND now() - query_start > interval '30 seconds') DESC,
          query_start ASC NULLS LAST
        LIMIT 50
      `),
      pool.query<{
        active_connections: number;
        max_connections: number;
        deadlocks: number;
        temp_bytes: string;
        blks_read: string;
        blks_hit: string;
        cache_hit_percent: number | null;
        database_size: string;
        stats_reset: string | null;
        server_version: string;
        server_started_at: string;
      }>(`
        SELECT
          (SELECT COUNT(*)::int FROM pg_stat_activity WHERE state = 'active') AS active_connections,
          current_setting('max_connections')::int AS max_connections,
          d.deadlocks::int AS deadlocks,
          pg_size_pretty(d.temp_bytes) AS temp_bytes,
          d.blks_read::text AS blks_read,
          d.blks_hit::text AS blks_hit,
          ROUND(
            100.0 * d.blks_hit / NULLIF(d.blks_hit + d.blks_read, 0),
            1
          ) AS cache_hit_percent,
          pg_size_pretty(pg_database_size(d.datname)) AS database_size,
          d.stats_reset,
          current_setting('server_version') AS server_version,
          pg_postmaster_start_time() AS server_started_at
        FROM pg_stat_database d
        WHERE d.datname = current_database()
      `),
      getRuntimeMetrics(),
    ]);

    return NextResponse.json({
      success: true,
      entries,
      activity: activity.rows,
      stats: database.rows[0] ?? null,
      runtime,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = errorMessage(error, "Could not load logs.");
    recordLog("error", "logs", message);

    return NextResponse.json({
      success: true,
      entries,
      activity: [],
      stats: null,
      warning: message,
      fetchedAt: new Date().toISOString(),
    });
  }
}

export async function DELETE() {
  clearLogs();

  return NextResponse.json({ success: true, message: "Logs cleared." });
}
