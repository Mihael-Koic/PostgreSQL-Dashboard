import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
import {
  createIdentitySession,
  enforceIpRateLimit,
  enforceLoginRateLimit,
  getIdentityPool,
  hashRateLimitValue,
  IDENTITY_NO_STORE_HEADERS,
  IdentityServiceError,
  markAuthAttemptSucceeded,
  publicUser,
  recordAuthAttempt,
  requestIp,
  serviceError,
  verifyPassword,
} from "@/lib/identity-auth";

type LoginBody = {
  email?: unknown;
  password?: unknown;
};

const DUMMY_PASSWORD_HASH = `scrypt$${Buffer.alloc(16).toString("base64url")}$${Buffer.alloc(64).toString("base64url")}`;

function readEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return null;
  }
  return email;
}

export async function POST(request: NextRequest) {
  let body: LoginBody;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("Invalid request body.");
    }
    body = parsed as LoginBody;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid request body." },
      { status: 400, headers: IDENTITY_NO_STORE_HEADERS },
    );
  }

  const email = readEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password || Buffer.byteLength(password, "utf8") > 1024) {
    return NextResponse.json(
      { success: false, error: "Invalid email or password." },
      { status: 400, headers: IDENTITY_NO_STORE_HEADERS },
    );
  }

  let client: PoolClient | undefined;

  try {
    client = await getIdentityPool().connect();
    const ipHash = hashRateLimitValue(requestIp(request));
    const emailHash = hashRateLimitValue(email);
    await enforceIpRateLimit(client, ipHash, "login");
    await enforceLoginRateLimit(client, emailHash, ipHash);
    const attemptId = await recordAuthAttempt(
      client,
      emailHash,
      ipHash,
      false,
    );

    const result = await client.query<{
      id: string | number;
      email: string;
      display_name: string;
      password_hash: string;
      disabled_at: Date | null;
    }>(
      `SELECT id, email, display_name, password_hash, disabled_at
       FROM pgm_auth.users
       WHERE email = $1
       LIMIT 1`,
      [email],
    );
    const userRow = result.rows[0];
    const validPassword = await verifyPassword(
      password,
      userRow?.password_hash ?? DUMMY_PASSWORD_HASH,
    );

    if (!userRow || userRow.disabled_at || !validPassword) {
      return NextResponse.json(
        { success: false, error: "Invalid email or password." },
        { status: 401, headers: IDENTITY_NO_STORE_HEADERS },
      );
    }

    const roles = await client.query<{ role_key: string }>(
      `SELECT role_key
       FROM pgm_auth.user_roles
       WHERE user_id = $1
       ORDER BY role_key`,
      [userRow.id],
    );
    const session = await createIdentitySession(client, String(userRow.id));
    await markAuthAttemptSucceeded(client, attemptId);

    return NextResponse.json({
      success: true,
      user: publicUser({
        ...userRow,
        roles: roles.rows.map((role) => role.role_key),
      }),
      token: session.token,
      expiresAt: session.expiresAt,
    }, { headers: IDENTITY_NO_STORE_HEADERS });
  } catch (error) {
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
