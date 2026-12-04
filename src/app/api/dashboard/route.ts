
import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getRuntimeMetrics } from "@/lib/runtime-metrics";

export async function GET() {
  try {
    const [
      databasesResult,
      connectionsResult,
      tablesResult,
      serverResult,
      largestTablesResult,
      runtimeMetrics,
    ] = await Promise.all([
      // Broj baza i ukupna veličina
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COALESCE(SUM(pg_database_size(datname)), 0)::bigint AS total_size_bytes
        FROM pg_database
        WHERE datistemplate = false
          AND datallowconn = true;
      `),

      // Aktivne i ukupne konekcije
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE state = 'active')::int AS active,
          COUNT(*) FILTER (WHERE state = 'idle')::int AS idle
        FROM pg_stat_activity
        WHERE datname = current_database();
      `),

      // Broj tablica u trenutno odabranoj bazi
      pool.query(`
        SELECT
          COUNT(*)::int AS total
        FROM information_schema.tables
        WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
          AND table_type = 'BASE TABLE';
      `),

      // Informacije o serveru
      pool.query(`
        SELECT
          current_database() AS database,
          current_setting('server_version') AS version,
          current_setting('max_connections')::int AS max_connections,
          pg_postmaster_start_time() AS started_at,
          now() AS server_time;
      `),

      // Pet najvećih tablica u trenutnoj bazi
      pool.query(`
        SELECT
          schemaname AS schema,
          relname AS name,
          pg_total_relation_size(
            quote_ident(schemaname) || '.' || quote_ident(relname)
          )::bigint AS size_bytes,
          pg_size_pretty(
            pg_total_relation_size(
              quote_ident(schemaname) || '.' || quote_ident(relname)
            )
          ) AS size
        FROM pg_stat_user_tables
        ORDER BY pg_total_relation_size(
          quote_ident(schemaname) || '.' || quote_ident(relname)
        ) DESC
        LIMIT 5;
      `),
      getRuntimeMetrics(),
    ]);

    const server = serverResult.rows[0];
    const connections = connectionsResult.rows[0];
    const databases = databasesResult.rows[0];

    const startedAt = new Date(server.started_at);
    const uptimeSeconds = Math.max(
      0,
      Math.floor((Date.now() - startedAt.getTime()) / 1000)
    );

    return NextResponse.json({
      success: true,

      metrics: {
        databases: databases.total,
        storageBytes: databases.total_size_bytes,
        tables: tablesResult.rows[0].total,
        connections: connections.total,
        activeConnections: connections.active,
        idleConnections: connections.idle,
      },

      server: {
        database: server.database,
        version: server.version,
        maxConnections: server.max_connections,
        startedAt: server.started_at,
        serverTime: server.server_time,
        uptimeSeconds,
      },

      runtime: runtimeMetrics,
      largestTables: largestTablesResult.rows,
    });
  } catch (error) {
    console.error("Dashboard API error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Could not load dashboard information.",
      },
      { status: 500 }
    );
  }
}
