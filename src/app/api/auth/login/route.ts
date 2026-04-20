import { getServerEnv, hasAuthConfig } from "@/lib/env";
import {
  AUTH_SESSION_COOKIE,
  createSignedSession,
  getSessionMaxAgeSeconds,
} from "@/lib/auth/session";

export const runtime = "nodejs";

function createAuthUnavailableResponse() {
  return Response.json(
    {
      ok: false,
      error:
        "AUTH_USERNAME / AUTH_PASSWORD / AUTH_SESSION_SECRET 尚未配置，登录功能不可用。",
    },
    { status: 503 },
  );
}

export async function POST(request: Request) {
  if (!hasAuthConfig()) {
    return createAuthUnavailableResponse();
  }

  const env = getServerEnv();
  const contentType = request.headers.get("content-type") ?? "";

  let username = "";
  let password = "";
  let redirectTo = "/";

  if (contentType.includes("application/json")) {
    const body = (await request.json()) as
      | { username?: string; password?: string; redirectTo?: string }
      | undefined;
    username = body?.username?.trim() ?? "";
    password = body?.password ?? "";
    redirectTo = body?.redirectTo ?? "/";
  } else {
    const formData = await request.formData();
    username = String(formData.get("username") ?? "").trim();
    password = String(formData.get("password") ?? "");
    redirectTo = String(formData.get("redirectTo") ?? "/");
  }

  if (username !== env.AUTH_USERNAME || password !== env.AUTH_PASSWORD) {
    if (contentType.includes("application/json")) {
      return Response.json(
        {
          ok: false,
          error: "用户名或密码错误。",
        },
        { status: 401 },
      );
    }

    const nextLoginUrl = new URL("/login", request.url);
    nextLoginUrl.searchParams.set("error", "invalid_credentials");
    nextLoginUrl.searchParams.set("redirectTo", redirectTo.startsWith("/") ? redirectTo : "/");
    return Response.redirect(nextLoginUrl, 303);
  }

  const session = createSignedSession(env.AUTH_USERNAME);
  const location = redirectTo.startsWith("/") ? redirectTo : "/";

  if (contentType.includes("application/json")) {
    return Response.json(
      {
        ok: true,
        redirectTo: location,
      },
      {
        status: 200,
        headers: {
          "set-cookie": `${AUTH_SESSION_COOKIE}=${session}; HttpOnly; Path=/; Max-Age=${getSessionMaxAgeSeconds()}; SameSite=Lax; ${
            env.NODE_ENV === "production" ? "Secure; " : ""
          }`,
        },
      },
    );
  }

  return new Response(null, {
    status: 303,
    headers: {
      location,
      "set-cookie": `${AUTH_SESSION_COOKIE}=${session}; HttpOnly; Path=/; Max-Age=${getSessionMaxAgeSeconds()}; SameSite=Lax; ${
        env.NODE_ENV === "production" ? "Secure; " : ""
      }`,
    },
  });
}
