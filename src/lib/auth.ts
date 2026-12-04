import "server-only";
import { cookies, headers } from "next/headers";
import {
  SESSION_COOKIE,
  decodeSession,
  type SessionData,
} from "@/lib/session";

export async function getSession(): Promise<SessionData | null> {
  const store = await cookies();
  let token = store.get(SESSION_COOKIE)?.value;

  if (!token) {
    const requestHeaders = await headers();
    const authorization = requestHeaders.get("authorization");

    if (authorization?.toLowerCase().startsWith("bearer ")) {
      token = authorization.slice(7).trim();
    }
  }

  return decodeSession(token);
}

export async function requireSession(): Promise<SessionData> {
  const session = await getSession();

  if (!session) {
    throw new Error("Not authenticated. Please log in again.");
  }

  return session;
}
