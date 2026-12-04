import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, decodeSession } from "@/lib/session";

const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

const corsHeaders = {
  "Access-Control-Allow-Origin": CORS_ORIGIN,
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
  Vary: "Origin",
};

function withCors(response: NextResponse) {
  for (const [key, value] of Object.entries(corsHeaders)) {
    response.headers.set(key, value);
  }

  return response;
}

function sessionToken(request: NextRequest) {
  const cookie = request.cookies.get(SESSION_COOKIE)?.value;
  if (cookie) return cookie;

  const authorization =
    request.headers.get("authorization") ||
    request.headers.get("x-api-key") ||
    "";

  if (authorization.toLowerCase().startsWith("bearer ")) {
    return authorization.slice(7).trim();
  }

  return authorization.trim() || undefined;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");
  const isAuthApi = pathname.startsWith("/api/auth/");
  const isIdentityApi = pathname.startsWith("/api/identity/");
  const isLoginPage = pathname === "/login";
  const isSetupGuidePage = pathname === "/setup-guide";

  if (isApi && request.method === "OPTIONS") {
    return withCors(new NextResponse(null, { status: 204 }));
  }

  const session = decodeSession(sessionToken(request));

  if (
    session?.mode === "demo" &&
    isApi &&
    pathname !== "/api/auth/logout" &&
    !pathname.startsWith("/api/demo/")
  ) {
    const destination = request.nextUrl.clone();
    destination.pathname = `/api/demo${pathname.slice("/api".length)}`;
    return withCors(NextResponse.rewrite(destination));
  }

  if (session && isLoginPage) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (!session && !isAuthApi && !isIdentityApi && !isLoginPage && !isSetupGuidePage) {
    if (isApi) {
      return withCors(
        NextResponse.json(
          { success: false, error: "Not authenticated." },
          { status: 401 },
        ),
      );
    }

    return NextResponse.redirect(new URL("/login", request.url));
  }

  const response = NextResponse.next();

  return isApi ? withCors(response) : response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)",
  ],
};
