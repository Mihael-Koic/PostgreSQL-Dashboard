import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
import { getSession } from "@/lib/auth";
import {
  getIdentityPool,
  hashPassword,
  IDENTITY_NO_STORE_HEADERS,
  IdentityServiceError,
  serviceError,
} from "@/lib/identity-auth";

type UserRow = {
  id: string;
  email: string;
  display_name: string;
  disabled_at: Date | null;
  created_at: Date;
  last_sign_in_at: Date | null;
  active_sessions: number;
  roles: string[];
};

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { success: false, error: message },
    { status, headers: IDENTITY_NO_STORE_HEADERS },
  );
}

async function requireManagerSession() {
  const session = await getSession();
  return session && session.mode !== "demo";
}

async function readJson(request: NextRequest): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? body as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function parseUserId(value: unknown) {
  if (typeof value !== "string" || !/^[1-9]\d{0,18}$/.test(value)) return null;

  try {
    const id = BigInt(value);
    return id <= BigInt("9223372036854775807") ? value : null;
  } catch {
    return null;
  }
}

function validPassword(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Buffer.byteLength(value, "utf8") >= 12 &&
    Buffer.byteLength(value, "utf8") <= 1024
  );
}

function toUser(row: UserRow) {
  return {
    id: String(row.id),
    email: row.email,
    displayName: row.display_name,
    disabledAt: row.disabled_at,
    createdAt: row.created_at,
    lastSignInAt: row.last_sign_in_at,
    activeSessions: Number(row.active_sessions),
    roles: row.roles ?? [],
  };
}

function failureResponse(error: unknown) {
  if (error instanceof IdentityServiceError) {
    return jsonError(error.message, error.status);
  }

  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  if (code === "23505") {
    return jsonError("A user with that email address already exists.", 409);
  }

  const failure = serviceError(error);
  return jsonError(failure.message, failure.status);
}

export async function GET(request: NextRequest) {
  if (!(await requireManagerSession())) {
    return jsonError("Dashboard session required.", 401);
  }

  const search = request.nextUrl.searchParams.get("search")?.trim().slice(0, 100) ?? "";
  const status = request.nextUrl.searchParams.get("status") ?? "all";
  const requestedPage = Number(request.nextUrl.searchParams.get("page") ?? "1");
  if (!["all", "active", "disabled"].includes(status)) {
    return jsonError("Unsupported user status filter.", 400);
  }
  if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) {
    return jsonError("Page must be a positive integer.", 400);
  }
  const pageSize = 20;
  const page = Math.min(requestedPage, 1_000_000);
  const offset = (page - 1) * pageSize;
  let client: PoolClient | undefined;

  try {
    client = await getIdentityPool().connect();
    const [statsResult, countResult, usersResult] = await Promise.all([
      client.query<{
        total: number;
        active: number;
        disabled: number;
      }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE disabled_at IS NULL)::int AS active,
           COUNT(*) FILTER (WHERE disabled_at IS NOT NULL)::int AS disabled
         FROM pgm_auth.users`,
      ),
      client.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total
         FROM pgm_auth.users u
         WHERE ($1 = ''
             OR position(lower($1) in lower(u.email)) > 0
             OR position(lower($1) in lower(u.display_name)) > 0)
           AND ($2 = 'all'
             OR ($2 = 'active' AND u.disabled_at IS NULL)
             OR ($2 = 'disabled' AND u.disabled_at IS NOT NULL))`,
        [search, status],
      ),
      client.query<UserRow>(
        `SELECT
           u.id::text AS id,
           u.email,
           u.display_name,
           u.disabled_at,
           u.created_at,
           MAX(s.created_at) AS last_sign_in_at,
           COUNT(DISTINCT s.token_hash) FILTER (
             WHERE s.revoked_at IS NULL AND s.expires_at > now()
           )::int AS active_sessions,
           COALESCE(
             array_agg(DISTINCT ur.role_key) FILTER (WHERE ur.role_key IS NOT NULL),
             ARRAY[]::text[]
           ) AS roles
         FROM pgm_auth.users u
         LEFT JOIN pgm_auth.sessions s ON s.user_id = u.id
         LEFT JOIN pgm_auth.user_roles ur ON ur.user_id = u.id
         WHERE ($1 = ''
             OR position(lower($1) in lower(u.email)) > 0
             OR position(lower($1) in lower(u.display_name)) > 0)
           AND ($2 = 'all'
             OR ($2 = 'active' AND u.disabled_at IS NULL)
             OR ($2 = 'disabled' AND u.disabled_at IS NOT NULL))
         GROUP BY u.id
         ORDER BY u.created_at DESC
         LIMIT $3 OFFSET $4`,
        [search, status, pageSize, offset],
      ),
    ]);

    return NextResponse.json(
      {
        success: true,
        stats: statsResult.rows[0] ?? { total: 0, active: 0, disabled: 0 },
        users: usersResult.rows.map(toUser),
        total: countResult.rows[0]?.total ?? 0,
        page,
        pageSize,
        search,
        status,
      },
      { headers: IDENTITY_NO_STORE_HEADERS },
    );
  } catch (error) {
    return failureResponse(error);
  } finally {
    client?.release();
  }
}

export async function POST(request: NextRequest) {
  if (!(await requireManagerSession())) {
    return jsonError("Dashboard session required.", 401);
  }

  const body = await readJson(request);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : "";
  const password = body?.password;

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonError("Enter a valid email address.", 400);
  }

  if (!displayName || displayName.length > 100) {
    return jsonError("Display name must be between 1 and 100 characters.", 400);
  }

  if (!validPassword(password)) {
    return jsonError("Password must be at least 12 characters and no more than 1024 bytes.", 400);
  }

  let client: PoolClient | undefined;
  let transactionStarted = false;

  try {
    const passwordHash = await hashPassword(password);
    client = await getIdentityPool().connect();
    await client.query("BEGIN");
    transactionStarted = true;

    const result = await client.query<UserRow>(
      `INSERT INTO pgm_auth.users (email, display_name, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id::text AS id, email, display_name, disabled_at, created_at,
         NULL::timestamptz AS last_sign_in_at, 0::int AS active_sessions,
         ARRAY[]::text[] AS roles`,
      [email, displayName, passwordHash],
    );
    const user = result.rows[0];

    await client.query(
      `INSERT INTO pgm_auth.user_roles (user_id, role_key)
       VALUES ($1, 'user')`,
      [user.id],
    );
    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json(
      { success: true, user: { ...toUser(user), roles: ["user"] } },
      { status: 201, headers: IDENTITY_NO_STORE_HEADERS },
    );
  } catch (error) {
    if (transactionStarted) await client?.query("ROLLBACK");
    return failureResponse(error);
  } finally {
    client?.release();
  }
}

export async function PATCH(request: NextRequest) {
  if (!(await requireManagerSession())) {
    return jsonError("Dashboard session required.", 401);
  }

  const body = await readJson(request);
  const id = parseUserId(body?.id);
  const action = body?.action;

  if (!id) return jsonError("A valid user id is required.", 400);
  if (
    action !== "set-status" &&
    action !== "reset-password" &&
    action !== "revoke-sessions" &&
    action !== "update-profile"
  ) {
    return jsonError("Unsupported user action.", 400);
  }

  if (action === "set-status" && typeof body?.disabled !== "boolean") {
    return jsonError("A disabled status is required.", 400);
  }

  if (action === "reset-password" && !validPassword(body?.password)) {
    return jsonError("Password must be at least 12 characters and no more than 1024 bytes.", 400);
  }

  const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : "";
  if (action === "update-profile" && (!displayName || displayName.length > 100)) {
    return jsonError("Display name must be between 1 and 100 characters.", 400);
  }

  let client: PoolClient | undefined;
  let transactionStarted = false;

  try {
    client = await getIdentityPool().connect();
    await client.query("BEGIN");
    transactionStarted = true;

    let result: { rowCount: number | null };

    if (action === "set-status") {
      result = await client.query(
        `UPDATE pgm_auth.users
         SET disabled_at = CASE WHEN $2 THEN now() ELSE NULL END,
             updated_at = now()
         WHERE id = $1`,
        [id, body?.disabled],
      );

      if (result.rowCount && body?.disabled) {
        await client.query(
          `UPDATE pgm_auth.sessions
           SET revoked_at = now()
           WHERE user_id = $1 AND revoked_at IS NULL`,
          [id],
        );
      }
    } else if (action === "reset-password") {
      const passwordHash = await hashPassword(body?.password as string);
      result = await client.query(
        `UPDATE pgm_auth.users
         SET password_hash = $2, updated_at = now()
         WHERE id = $1`,
        [id, passwordHash],
      );

      if (result.rowCount) {
        await client.query(
          `UPDATE pgm_auth.sessions
           SET revoked_at = now()
           WHERE user_id = $1 AND revoked_at IS NULL`,
          [id],
        );
      }
    } else if (action === "revoke-sessions") {
      result = await client.query(
        `UPDATE pgm_auth.sessions
         SET revoked_at = now()
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [id],
      );
    } else {
      result = await client.query(
        `UPDATE pgm_auth.users
         SET display_name = $2, updated_at = now()
         WHERE id = $1`,
        [id, displayName],
      );
    }

    if (action !== "revoke-sessions" && result.rowCount === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;
      return jsonError("User not found.", 404);
    }

    await client.query("COMMIT");
    transactionStarted = false;
    return NextResponse.json(
      { success: true, affected: result.rowCount ?? 0 },
      { headers: IDENTITY_NO_STORE_HEADERS },
    );
  } catch (error) {
    if (transactionStarted) await client?.query("ROLLBACK");
    return failureResponse(error);
  } finally {
    client?.release();
  }
}

export async function DELETE(request: NextRequest) {
  if (!(await requireManagerSession())) {
    return jsonError("Dashboard session required.", 401);
  }

  const body = await readJson(request);
  const id = parseUserId(body?.id);
  if (!id) return jsonError("A valid user id is required.", 400);
  if (body?.confirmed !== true) return jsonError("Confirm user deletion first.", 400);

  let client: PoolClient | undefined;

  try {
    client = await getIdentityPool().connect();
    const result = await client.query(
      "DELETE FROM pgm_auth.users WHERE id = $1",
      [id],
    );

    if (result.rowCount === 0) return jsonError("User not found.", 404);

    return NextResponse.json(
      { success: true },
      { headers: IDENTITY_NO_STORE_HEADERS },
    );
  } catch (error) {
    return failureResponse(error);
  } finally {
    client?.release();
  }
}
