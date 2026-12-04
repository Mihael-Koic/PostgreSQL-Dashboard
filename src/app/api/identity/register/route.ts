import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
import {
  createIdentitySession,
  enforceIpRateLimit,
  getIdentityPool,
  hashPassword,
  hashRateLimitValue,
  IdentityServiceError,
  IDENTITY_NO_STORE_HEADERS,
  markAuthAttemptSucceeded,
  publicUser,
  recordAuthAttempt,
  requestIp,
  serviceError,
} from "@/lib/identity-auth";

type RegisterBody = {
  email?: unknown;
  password?: unknown;
  displayName?: unknown;
};

function readEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return null;
  }
  return email;
}

export async function POST(request: NextRequest) {
  const configuration = {
    signupsEnabled: process.env.AUTH_ALLOW_SIGNUPS === "true",
  };

  if (!configuration.signupsEnabled) {
    return NextResponse.json(
      {
        success: false,
        error: "Registration is disabled. Set AUTH_ALLOW_SIGNUPS=true to enable it.",
      },
      { status: 403, headers: IDENTITY_NO_STORE_HEADERS },
    );
  }

  let body: RegisterBody;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("Invalid request body.");
    }
    body = parsed as RegisterBody;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body." },
      { status: 400, headers: IDENTITY_NO_STORE_HEADERS },
    );
  }

  const email = readEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const suppliedName =
    typeof body.displayName === "string" ? body.displayName.trim() : "";
  const displayName = suppliedName || email?.split("@")[0] || "";
  const passwordLength = [...password].length;

  if (!email || displayName.length < 1 || displayName.length > 100) {
    return NextResponse.json(
      { success: false, error: "Enter a valid email and display name." },
      { status: 400, headers: IDENTITY_NO_STORE_HEADERS },
    );
  }

  if (passwordLength < 12 || Buffer.byteLength(password, "utf8") > 1024) {
    return NextResponse.json(
      { success: false, error: "Password must be at least 12 characters." },
      { status: 400, headers: IDENTITY_NO_STORE_HEADERS },
    );
  }

  let client: PoolClient | undefined;

  try {
    client = await getIdentityPool().connect();
    const ipHash = hashRateLimitValue(requestIp(request));
    await enforceIpRateLimit(client, ipHash, "signup");
    const attemptId = await recordAuthAttempt(
      client,
      hashRateLimitValue(email),
      ipHash,
      false,
    );

    const passwordHash = await hashPassword(password);
    await client.query("BEGIN");

    const inserted = await client.query<{
      id: string | number;
      email: string;
      display_name: string;
    }>(
      `INSERT INTO pgm_auth.users (email, display_name, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, display_name`,
      [email, displayName, passwordHash],
    );
    const userRow = inserted.rows[0];

    await client.query(
      `INSERT INTO pgm_auth.user_roles (user_id, role_key)
       VALUES ($1, 'user')`,
      [userRow.id],
    );

    const roles = await client.query<{ role_key: string }>(
      `SELECT role_key
       FROM pgm_auth.user_roles
       WHERE user_id = $1
       ORDER BY role_key`,
      [userRow.id],
    );
    const session = await createIdentitySession(client, String(userRow.id));
    await markAuthAttemptSucceeded(client, attemptId);
    await client.query("COMMIT");

    return NextResponse.json(
      {
        success: true,
        user: publicUser({
          ...userRow,
          roles: roles.rows.map((role) => role.role_key),
        }),
        token: session.token,
        expiresAt: session.expiresAt,
      },
      { status: 201, headers: IDENTITY_NO_STORE_HEADERS },
    );
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => undefined);

    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "";

    if (code === "23505") {
      return NextResponse.json(
        { success: false, error: "An account with that email already exists." },
        { status: 409, headers: IDENTITY_NO_STORE_HEADERS },
      );
    }

    if (error instanceof IdentityServiceError) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: error.status, headers: IDENTITY_NO_STORE_HEADERS },
      );
    }

    const failure = serviceError(error);
    return NextResponse.json(
      { success: false, error: failure.message },
      { status: failure.status, headers: IDENTITY_NO_STORE_HEADERS },
    );
  } finally {
    client?.release();
  }
}
