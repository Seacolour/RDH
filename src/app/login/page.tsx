import { hasAuthConfig } from "@/lib/env";

type LoginPageProps = {
  searchParams: Promise<{
    redirectTo?: string;
    error?: string;
  }>;
};

function resolveRedirectTo(value: string | undefined) {
  if (!value || !value.startsWith("/")) {
    return "/";
  }

  return value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const redirectTo = resolveRedirectTo(params.redirectTo);
  const invalidCredentials = params.error === "invalid_credentials";
  const authConfigured = hasAuthConfig();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <h1 className="text-2xl font-semibold text-slate-950">登录 MRDH</h1>
        <p className="mt-2 text-sm text-slate-600">
          内部项目统一权限，登录后即可访问管理页与文档聚合页面。
        </p>

        {!authConfigured ? (
          <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            未配置鉴权环境变量。请在 `.env.local` 中设置 `AUTH_USERNAME`、
            `AUTH_PASSWORD`、`AUTH_SESSION_SECRET`。
          </div>
        ) : null}

        {invalidCredentials ? (
          <div className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            用户名或密码错误，请重试。
          </div>
        ) : null}

        <form className="mt-6 space-y-4" method="post" action="/api/auth/login">
          <input type="hidden" name="redirectTo" value={redirectTo} />
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">用户名</span>
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
              type="text"
              name="username"
              autoComplete="username"
              required
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">密码</span>
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-200"
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button
            type="submit"
            disabled={!authConfigured}
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            登录
          </button>
        </form>
      </section>
    </main>
  );
}
