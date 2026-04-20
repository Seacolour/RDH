import { NextResponse, type NextRequest } from "next/server";

import { AUTH_SESSION_COOKIE, verifySignedSession } from "@/lib/auth/session";
import { hasAuthConfig } from "@/lib/env";

const PUBLIC_PATH_PREFIXES = ["/_next", "/favicon.ico", "/login"];
const PUBLIC_API_PATHS = [
  "/api/health",
  "/api/github/webhook",
  "/api/auth/login",
  "/api/auth/logout",
];

function isPublicPath(pathname: string) {
  if (PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }

  if (PUBLIC_API_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return true;
  }

  return false;
}

function buildLoginUrl(request: NextRequest) {
  const loginUrl = new URL("/login", request.url);
  if (request.nextUrl.pathname !== "/") {
    const fullPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set("redirectTo", fullPath);
  }
  return loginUrl;
}

export function proxy(request: NextRequest) {
  if (!hasAuthConfig()) {
    return NextResponse.next();
  }

  const pathname = request.nextUrl.pathname;
  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get(AUTH_SESSION_COOKIE)?.value;
  const session = verifySignedSession(sessionCookie);

  if (session) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api")) {
    return Response.json(
      {
        ok: false,
        error: "Unauthorized",
      },
      { status: 401 },
    );
  }

  return NextResponse.redirect(buildLoginUrl(request));
}

export const config = {
  matcher: ["/((?!.*\\..*).*)"],
};
