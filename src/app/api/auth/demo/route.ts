import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  encodeSession,
  sessionCookieOptions,
} from "@/lib/session";

export async function POST() {
  const now = Math.floor(Date.now() / 1000);
  const token = encodeSession({
    host: "demo.local",
    port: 5432,
    database: "postgres",
    user: "demo_user",
    password: "",
    ssl: "require",
    iat: now,
    mode: "demo",
    demoId: randomUUID(),
  });

  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE, token, {
    ...sessionCookieOptions(),
    maxAge: SESSION_MAX_AGE,
  });
  return response;
}
