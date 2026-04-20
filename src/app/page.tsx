import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-6 py-8 lg:px-10">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <span className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 font-medium text-slate-700">
            MRDH
          </span>
          <span>Private GitHub docs aggregation</span>
        </div>
        <div className="max-w-4xl space-y-4">
          <h1 className="text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
            用更接近 GitHub 的简洁后台，把多个私有仓库的{" "}
            <span className="font-mono text-sky-700">docs/</span> 聚合成一个可维护的站点
          </h1>
          <p className="max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
            当前工程已经接上 Next.js、PostgreSQL、Redis、GitHub App
            和真实同步 Worker。现在你可以从后台录入仓库、手动触发同步，并在同步记录页查看执行情况。
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/admin/repos"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            进入仓库接入台
          </Link>
          <Link
            href="/admin/sync-runs"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            查看同步记录
          </Link>
          <Link
            href="/api/health"
            className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            健康检查
          </Link>
          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              退出登录
            </button>
          </form>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: "仓库接入",
            body: "通过表单录入 installation id、repo id、owner、branch 和 docs 路径，仓库配置会直接写入 PostgreSQL。",
          },
          {
            title: "手动同步",
            body: "后台可以一键把仓库加入 BullMQ 队列，Worker 会去 GitHub 扫描 docs/、解析 Markdown、更新文档与附件元数据。",
          },
          {
            title: "同步日志",
            body: "最近同步记录页会展示触发方式、分支、变更数量、删除数量以及失败原因，便于你做联调和排障。",
          },
        ].map((item) => (
          <article
            key={item.title}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
          >
            <h2 className="text-lg font-semibold text-slate-950">{item.title}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">{item.body}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h2 className="text-xl font-semibold text-slate-950">当前可直接验证的链路</h2>
          <div className="mt-5 grid gap-3">
            {[
              "先在后台录入一个仓库配置。",
              "启动 worker: npm run worker:dev。",
              "在仓库列表里点击“立即同步”。",
              "去同步记录页确认 docs/ 是否成功入库。",
            ].map((step, index) => (
              <div
                key={step}
                className="flex items-start gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-4"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white text-sm font-semibold text-slate-700">
                  {index + 1}
                </div>
                <p className="text-sm leading-7 text-slate-600">{step}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h2 className="text-xl font-semibold text-slate-950">开发命令</h2>
          <div className="mt-5 space-y-3 font-mono text-sm text-slate-800">
            {[
              "npm run dev",
              "npm run worker:dev",
              "npm run lint",
              "npm run build",
            ].map((command) => (
              <div
                key={command}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                {command}
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
