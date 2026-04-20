import Link from "next/link";

type AdminShellProps = {
  active: "repos" | "sync-runs";
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
};

const navItems = [
  { href: "/admin/repos", label: "仓库接入", key: "repos" },
  { href: "/admin/sync-runs", label: "同步记录", key: "sync-runs" },
] as const;

export function AdminShell({
  active,
  eyebrow,
  title,
  description,
  children,
}: AdminShellProps) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-6 py-8 lg:px-10">
      <header className="sticky top-0 z-20 -mx-6 border-b border-slate-200 bg-white/92 px-6 py-4 backdrop-blur lg:-mx-10 lg:px-10">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Repo Docs Hub
            </Link>
            <nav className="flex items-center gap-2">
              {navItems.map((item) => {
                const selected = item.key === active;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex h-10 items-center rounded-lg px-3 text-sm font-medium transition ${
                      selected
                        ? "border border-slate-300 bg-slate-900 text-white"
                        : "border border-transparent text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <Link
            href="/api/health"
            className="hidden rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 sm:inline-flex"
          >
            健康检查
          </Link>
        </div>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <p className="text-sm font-medium text-slate-500">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
          {title}
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-8 text-slate-600">
          {description}
        </p>
      </section>

      {children}
    </main>
  );
}
