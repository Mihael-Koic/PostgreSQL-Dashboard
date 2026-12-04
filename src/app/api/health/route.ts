import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { errorMessage } from "@/lib/pg-utils";
import { recordLog } from "@/lib/logger";

export type HealthIssue = { id: string; severity: "error" | "warning"; title: string; detail: string; href: string };

export async function GET() {
  const issues: HealthIssue[] = [];

  try {
    const [activity, settings] = await Promise.all([
      pool.query<{ long_running: number; blocked: number; idle_in_transaction: number; active: number }>(`SELECT COUNT(*) FILTER (WHERE state = 'active' AND query_start IS NOT NULL AND now() - query_start > interval '30 seconds')::int AS long_running, COUNT(*) FILTER (WHERE cardinality(pg_blocking_pids(pid)) > 0)::int AS blocked, COUNT(*) FILTER (WHERE state = 'idle in transaction' AND state_change IS NOT NULL AND now() - state_change > interval '5 minutes')::int AS idle_in_transaction, COUNT(*) FILTER (WHERE state = 'active')::int AS active FROM pg_stat_activity WHERE pid <> pg_backend_pid()`),
      pool.query<{ used: number; max_connections: number; deadlocks: number }>(`SELECT (SELECT COUNT(*)::int FROM pg_stat_activity) AS used, current_setting('max_connections')::int AS max_connections, COALESCE((SELECT deadlocks::int FROM pg_stat_database WHERE datname = current_database()), 0) AS deadlocks`),
    ]);

    const row = activity.rows[0];
    const stats = settings.rows[0];
    const usage = stats.max_connections ? Math.round((stats.used / stats.max_connections) * 100) : 0;

    // Notifications are reserved for database failures / queries that cannot proceed.
    if (row.blocked > 0) {
      issues.push({ id: "blocked", severity: "error", title: "Blocked queries", detail: `${row.blocked} ${row.blocked === 1 ? "query is" : "queries are"} waiting on a lock.`, href: "/logs" });
    }

    await pool.query("SELECT 1");

    return NextResponse.json({
      success: true,
      healthy: issues.length === 0,
      issues,
      activity: { active: row.active, longRunning: row.long_running, blocked: row.blocked, idleInTransaction: row.idle_in_transaction, connectionUsage: usage, connections: stats.used, maxConnections: stats.max_connections, deadlocks: stats.deadlocks },
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = errorMessage(error, "Database health check failed.");
    recordLog("error", "health", message);
    return NextResponse.json({
      success: false,
      healthy: false,
      issues: [{ id: "unreachable", severity: "error", title: "Database unreachable", detail: message, href: "/settings" }],
      checkedAt: new Date().toISOString(),
    }, { status: 503 });
  }
}
