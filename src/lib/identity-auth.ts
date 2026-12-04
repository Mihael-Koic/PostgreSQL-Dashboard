import "server-only";
import {
  createHash,
  createHmac,
  randomBytes,
  scrypt as nodeScrypt,
  timingSafeEqual,
} from "node:crypto";
import { Pool, type PoolClient } from "pg";

const SESSION_TTL_SECONDS = 60 * 60 * 12;
const PASSWORD_HASH_LENGTH = 64;
const LOGIN_ATTEMPT_WINDOW_MINUTES = 15;
const MAX_FAILED_LOGINS = 8;
const MAX_SIGNUPS_PER_IP = 10;

let identityPool: Pool | undefined;

export const IDENTITY_NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  Pragma: "no-cache",
};

export class IdentityServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "IdentityServiceError";
  }
}

export type IdentityUser = {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
};

function configuredSecret() {
  const secret = process.env.AUTH_SECRET?.trim();

  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new IdentityServiceError(
      "Set AUTH_SECRET to a random value of at least 32 characters before enabling the Auth API.",
      503,
    );
  }

  return secret;
}

export function getIdentityPool() {
  const connectionString = process.env.AUTH_DATABASE_URL?.trim();

  if (!connectionString) {
    throw new IdentityServiceError(
      "Set AUTH_DATABASE_URL to a restricted PostgreSQL connection for the Auth API.",
      503,
    );
  }

  configuredSecret();

  if (!identityPool) {
    identityPool = new Pool({
      connectionString,
      application_name: "pg-manager-identity-api",
      max: 5,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000,
    });
  }

  return identityPool;
}

export function identityConfiguration() {
  const secret = process.env.AUTH_SECRET?.trim();

  return {
    databaseConfigured: Boolean(process.env.AUTH_DATABASE_URL?.trim()),
    secretConfigured: Boolean(secret && Buffer.byteLength(secret) >= 32),
    signupsEnabled: process.env.AUTH_ALLOW_SIGNUPS === "true",
  };
}

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    nodeScrypt(password, salt, PASSWORD_HASH_LENGTH, (error, key) => {
      if (error) reject(error);
      else resolve(key as Buffer);
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const derived = await deriveKey(password, salt);

  return `scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algorithm, encodedSalt, encodedHash] = stored.split("$");

  if (algorithm !== "scrypt" || !encodedSalt || !encodedHash) return false;

  try {
    const salt = Buffer.from(encodedSalt, "base64url");
    const expected = Buffer.from(encodedHash, "base64url");

    if (salt.length !== 16 || expected.length !== PASSWORD_HASH_LENGTH) {
      return false;
    }

    const actual = await deriveKey(password, salt);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashRateLimitValue(value: string) {
  return createHmac("sha256", configuredSecret()).update(value).digest("hex");
}

export function requestIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  return forwarded || realIp || "unknown";
}

export async function enforceIpRateLimit(
  client: PoolClient,
  ipHash: string,
  kind: "login" | "signup",
) {
  const interval =
    kind === "login"
      ? `${LOGIN_ATTEMPT_WINDOW_MINUTES} minutes`
      : "1 hour";
  const maximum = kind === "login" ? 30 : MAX_SIGNUPS_PER_IP;
  const result = await client.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM pgm_auth.auth_attempts
     WHERE ip_hash = $1
       AND attempted_at > now() - $2::interval
       AND ($3::text <> 'login' OR succeeded = false)`,
    [ipHash, interval, kind],
  );

  if (result.rows[0]?.total >= maximum) {
    throw new IdentityServiceError(
      "Too many authentication attempts. Try again later.",
      429,
    );
  }
}

export async function enforceLoginRateLimit(
  client: PoolClient,
  emailHash: string,
  ipHash: string,
) {
  const result = await client.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM pgm_auth.auth_attempts
     WHERE email_hash = $1
       AND ip_hash = $2
       AND succeeded = false
       AND attempted_at > now() - $3::interval`,
    [emailHash, ipHash, `${LOGIN_ATTEMPT_WINDOW_MINUTES} minutes`],
  );

  if (result.rows[0]?.total >= MAX_FAILED_LOGINS) {
    throw new IdentityServiceError(
      "Too many authentication attempts. Try again later.",
      429,
    );
  }
}

export async function recordAuthAttempt(
  client: PoolClient,
  emailHash: string | null,
  ipHash: string,
  succeeded: boolean,
) {
  const result = await client.query<{ id: number | string }>(
    `INSERT INTO pgm_auth.auth_attempts (email_hash, ip_hash, succeeded)
     VALUES ($1, $2, $3)`,
    [emailHash, ipHash, succeeded],
  );

  const id = result.rows[0]?.id;

  await client.query(
    `DELETE FROM pgm_auth.auth_attempts
     WHERE attempted_at < now() - interval '24 hours'`,
  );

  return id;
}

export async function markAuthAttemptSucceeded(
  client: PoolClient,
  attemptId: number | string | undefined,
) {
  if (attemptId === undefined) return;

  await client.query(
    `UPDATE pgm_auth.auth_attempts
     SET succeeded = true
     WHERE id = $1`,
    [attemptId],
  );
}

export async function createIdentitySession(client: PoolClient, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await client.query(
    `DELETE FROM pgm_auth.sessions
     WHERE expires_at <= now()
        OR revoked_at < now() - interval '30 days'`,
  );
  await client.query(
    `INSERT INTO pgm_auth.sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, $3)`,
    [hashSessionToken(token), userId, expiresAt],
  );

  return { token, expiresAt: expiresAt.toISOString() };
}

export function readBearerToken(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+([A-Za-z0-9_-]{40,60})$/i);
  return match?.[1] ?? null;
}

export function serviceError(error: unknown) {
  if (error instanceof IdentityServiceError) {
    return { status: error.status, message: error.message };
  }

  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";

  if (code === "42P01" || code === "3F000") {
    return {
      status: 503,
      message: "Auth SQL schema is missing. Apply the setup SQL from the Authentication page.",
    };
  }

  return {
    status: 503,
    message: "The Auth API is temporarily unavailable. Check its database configuration.",
  };
}

export function publicUser(row: {
  id: string | number;
  email: string;
  display_name: string;
  roles: string[] | null;
}): IdentityUser {
  return {
    id: String(row.id),
    email: row.email,
    displayName: row.display_name,
    roles: row.roles ?? [],
  };
}

export async function getIdentityUserForSession(
  client: PoolClient,
  token: string,
) {
  const result = await client.query<{
    id: string | number;
    email: string;
    display_name: string;
    roles: string[] | null;
  }>(
    `SELECT
       u.id,
       u.email,
       u.display_name,
       array_remove(array_agg(ur.role_key), NULL) AS roles
     FROM pgm_auth.sessions s
     JOIN pgm_auth.users u ON u.id = s.user_id
     LEFT JOIN pgm_auth.user_roles ur ON ur.user_id = u.id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > now()
       AND u.disabled_at IS NULL
     GROUP BY u.id, u.email, u.display_name
     LIMIT 1`,
    [hashSessionToken(token)],
  );

  const row = result.rows[0];
  return row ? publicUser(row) : null;
}
