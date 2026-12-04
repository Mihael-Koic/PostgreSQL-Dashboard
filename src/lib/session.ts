import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const SESSION_COOKIE = "pgm_session";
export const SESSION_MAX_AGE = 60 * 60 * 12;

export type SslMode = "disable" | "prefer" | "require";

export type SessionData = {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: SslMode;
  iat: number;
  mode?: "demo";
  demoId?: string;
};

export type PublicSession = Omit<SessionData, "password" | "demoId"> & {
  hasPassword: boolean;
  writable: boolean;
};

function secret() {
  return (
    process.env.AUTH_SECRET ||
    process.env.PGPASSWORD ||
    "pg-manager-development-secret"
  );
}

function key() {
  return createHash("sha256").update(`pg-manager:${secret()}`).digest();
}

export function encodeSession(data: SessionData) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(data), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return [iv, tag, encrypted].map((part) => part.toString("base64url")).join(".");
}

export function decodeSession(token: string | undefined | null): SessionData | null {
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const [iv, tag, encrypted] = parts.map((part) =>
      Buffer.from(part, "base64url"),
    );
    const decipher = createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");

    const data = JSON.parse(decrypted) as SessionData;

    if (
      !data ||
      typeof data.host !== "string" ||
      typeof data.port !== "number" ||
      typeof data.database !== "string" ||
      typeof data.user !== "string" ||
      typeof data.password !== "string" ||
      (data.mode !== undefined && data.mode !== "demo") ||
      (data.mode === "demo" &&
        (typeof data.demoId !== "string" ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            data.demoId,
          )))
    ) {
      return null;
    }

    if (
      typeof data.iat === "number" &&
      Date.now() / 1000 - data.iat > SESSION_MAX_AGE
    ) {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}

export function publicSession(data: SessionData): PublicSession {
  return {
    host: data.host,
    port: data.port,
    database: data.database,
    user: data.user,
    ssl: data.ssl,
    iat: data.iat,
    hasPassword: data.password.length > 0,
    writable: true,
    ...(data.mode === "demo" ? { mode: "demo" as const } : {}),
  };
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}
