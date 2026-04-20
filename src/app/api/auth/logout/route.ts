import { AUTH_SESSION_COOKIE } from "@/lib/auth/session";
import { getServerEnv } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const env = getServerEnv();
  const contentType = request.headers.get("content-type") ?? "";

  const responseHeaders: Record<string, string> = {
    "set-cookie": `${AUTH_SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax; ${
      env.NODE_ENV === "production" ? "Secure; " : ""
    }`,
  };

  if (contentType.includes("application/json")) {
    return Response.json({ ok: true }, { status: 200, headers: responseHeaders });
  }

  return new Response(null, {
    status: 303,
    headers: {
      ...responseHeaders,
      location: "/login",
    },
  });
}
