import { NextResponse } from "next/server";
import { createPool, getSessionConnection } from "@/lib/db";
import { errorMessage } from "@/lib/pg-utils";
import { recordLog } from "@/lib/logger";

export async function POST() {
  const started = performance.now();
  let probe: ReturnType<typeof createPool> | null = null;

  try {
    const session = await getSessionConnection();
    probe = createPool(session, session.database, 1);
    const result = await probe.query<{
      version: string;
      current_database: string;
      current_user: string;
      ssl: boolean | null;
      server_time: string;
    }>(`SELECT version() AS version, current_database() AS current_database, current_user AS current_user, (SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()) AS ssl, now()::text AS server_time`);

    const row = result.rows[0];
    const latency = Math.max(1, Math.round(performance.now() - started));
    recordLog("info", "connection", `Connection test succeeded for ${row.current_database}.`);

    return NextResponse.json({
      success: true,
      ok: true,
      latency,
      message: `Connected to ${row.current_database} in ${latency} ms.`,
      server: {
        host: session.host,
        port: session.port,
        database: row.current_database,
        user: row.current_user,
        version: row.version.split(",")[0],
        ssl: Boolean(row.ssl),
        serverTime: row.server_time,
      },
    });
  } catch (error) {
    const message = errorMessage(error, "Connection test failed.");
    recordLog("error", "connection", message);
    return NextResponse.json(
      { success: false, ok: false, latency: Math.round(performance.now() - started), error: message },
      { status: 503 },
    );
  } finally {
    await probe?.end().catch(() => undefined);
  }
}
