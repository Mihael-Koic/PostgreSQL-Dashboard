import { NextResponse } from "next/server";
import { getPoolStats, getSessionConnection, pool } from "@/lib/db";
import { errorMessage } from "@/lib/pg-utils";
import path from "node:path";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        current_database() AS database,
        current_user AS current_user,
        version() AS version,
        current_setting('server_version') AS server_version,
        current_setting('server_encoding') AS encoding,
        current_setting('TimeZone') AS timezone,
        current_setting('max_connections')::int AS max_connections,
        current_setting('shared_buffers') AS shared_buffers,
        current_setting('work_mem') AS work_mem,
        current_setting('maintenance_work_mem') AS maintenance_work_mem,
        current_setting('statement_timeout') AS statement_timeout,
        current_setting('idle_in_transaction_session_timeout', true) AS idle_in_transaction_timeout,
        current_setting('default_transaction_isolation') AS transaction_isolation,
        current_setting('ssl', true) AS ssl,
        pg_postmaster_start_time() AS started_at,
        pg_size_pretty(pg_database_size(current_database())) AS database_size
    `);

    const settings = result.rows[0] ?? {};
    const session = await getSessionConnection();
    const poolStats = await getPoolStats();
    const startedAt = settings.started_at
      ? new Date(settings.started_at)
      : null;

    return NextResponse.json({
      success: true,
      server: {
        database: settings.database,
        user: settings.current_user,
        version: settings.version,
        serverVersion: settings.server_version,
        encoding: settings.encoding,
        timezone: settings.timezone,
        maxConnections: settings.max_connections,
        sharedBuffers: settings.shared_buffers,
        workMem: settings.work_mem,
        maintenanceWorkMem: settings.maintenance_work_mem,
        statementTimeout: settings.statement_timeout,
        idleInTransactionTimeout: settings.idle_in_transaction_timeout,
        transactionIsolation: settings.transaction_isolation,
        ssl: settings.ssl,
        databaseSize: settings.database_size,
        startedAt: settings.started_at,
        uptimeSeconds: startedAt
          ? Math.max(
              0,
              Math.floor((Date.now() - startedAt.getTime()) / 1000),
            )
          : 0,
      },
      connection: {
        host: session.host,
        port: session.port,
        user: session.user,
        database: session.database,
        passwordConfigured: session.password.length > 0,
        sslMode: session.ssl,
      },
      app: {
        nodeVersion: process.version,
        platform: process.platform,
        architecture: process.arch,
        environment: process.env.NODE_ENV || "development",
        backupDirectory:
          process.env.BACKUP_DIR || path.join(process.cwd(), "backups"),
      },
      pool: poolStats,
    });
  } catch (error) {
    console.error("Settings loading failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: errorMessage(error, "Could not load settings."),
      },
      { status: 500 },
    );
  }
}
