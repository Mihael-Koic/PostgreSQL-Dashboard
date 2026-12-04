import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/session";
import { getSession } from "@/lib/auth";
import { clearDemoState } from "@/lib/demo-store";

export async function POST() {
  const session = await getSession();
  if (session?.mode === "demo" && session.demoId) {
    clearDemoState(session.demoId);
  }

  const response = NextResponse.json({
    success: true,
    message: "Logged out.",
  });

  response.cookies.set(SESSION_COOKIE, "", {
    ...sessionCookieOptions(),
    maxAge: 0,
  });

  return response;
}
