import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";
import {
  SESSION_COOKIE,
  encodeSession,
  publicSession,
  sessionCookieOptions,
  type SessionData,
  type SslMode,
} from "@/lib/session";

type LoginBody = {
  host?: string;
  port?: number | string;
  database?: string;
  user?: string;
  password?: string;
  ssl?: SslMode;
};

const SSL_MODES: SslMode[] = ["disable", "prefer", "require"];

export async function POST(request: NextRequest) {
  let body: LoginBody;

  try {
    body = (await request.json()) as LoginBody;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body." },
      { status: 400 },
    );
  }

  const host = String(body.host || "").trim();
  const port = Number(body.port || 5432);
  const database = String(body.database || "").trim();
  const user = String(body.user || "").trim();
  const password = String(body.password ?? "");
  const ssl: SslMode = SSL_MODES.includes(body.ssl as SslMode)
    ? (body.ssl as SslMode)
    : "prefer";

  if (!host || host.length > 255) {
    return NextResponse.json(
      { success: false, error: "Enter a valid database host." },
      { status: 400 },
    );
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return NextResponse.json(
      { success: false, error: "Enter a valid port (1–65535)." },
      { status: 400 },
    );
  }

  if (!database || !user) {
    return NextResponse.json(
      { success: false, error: "Database and user are required." },
      { status: 400 },
    );
  }

  const probe = new Pool({
    host,
    port,
    database,
    user,
    password,
    max: 1,
    connectionTimeoutMillis: 8000,
    ssl: ssl === "require" ? { rejectUnauthorized: false } : undefined,
  });

  try {
    const result = await probe.query<{
      current_user: string;
      version: string;
      is_superuser: boolean;
      can_create_db: boolean;
    }>(
      `SELECT
         current_user,
         version() AS version,
         (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS is_superuser,
         (SELECT rolcreatedb FROM pg_roles WHERE rolname = current_user) AS can_create_db`,
    );

    const row = result.rows[0];
    const session: SessionData = {
      host,
      port,
      database,
      user,
      password,
      ssl,
      iat: Math.floor(Date.now() / 1000),
    };

    const token = encodeSession(session);
    const response = NextResponse.json({
      success: true,
      message: `Connected to ${database} as ${row.current_user}.`,
      token,
      session: publicSession(session),
      role: {
        name: row.current_user,
        superuser: Boolean(row.is_superuser),
        canCreateDatabase: Boolean(row.can_create_db),
      },
      server: {
        version: row.version.split(" ").slice(0, 2).join(" "),
      },
    });

    response.cookies.set(
      SESSION_COOKIE,
      token,
      sessionCookieOptions(),
    );

    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not connect.";

    return NextResponse.json(
      {
        success: false,
        error: `Login failed: ${message}`,
      },
      { status: 401 },
    );
  } finally {
    await probe.end().catch(() => undefined);
  }
}
