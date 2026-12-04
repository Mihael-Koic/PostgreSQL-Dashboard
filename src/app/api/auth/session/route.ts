import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import { publicSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401 },
    );
  }

  try {
    const result = await pool.query<{
      current_user: string;
      version: string;
      is_superuser: boolean;
      can_create_db: boolean;
      database_size: string;
    }>(
      `SELECT
         current_user,
         version() AS version,
         (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS is_superuser,
         (SELECT rolcreatedb FROM pg_roles WHERE rolname = current_user) AS can_create_db,
         pg_size_pretty(pg_database_size(current_database())) AS database_size`,
    );

    const row = result.rows[0];

    return NextResponse.json({
      success: true,
      session: publicSession(session),
      role: {
        name: row.current_user,
        superuser: Boolean(row.is_superuser),
        canCreateDatabase: Boolean(row.can_create_db),
      },
      server: {
        version: row.version.split(" ").slice(0, 2).join(" "),
        databaseSize: row.database_size,
      },
    });
  } catch (error) {
    return NextResponse.json({
      success: true,
      session: publicSession(session),
      role: null,
      server: null,
      warning:
        error instanceof Error ? error.message : "Server is not reachable.",
    });
  }
}
