import { AdminShell } from "@/components/admin/admin-shell";
import { SyncRunList } from "@/components/admin/sync-run-list";
import { getRecentSyncRuns } from "@/lib/admin/queries";

export const dynamic = "force-dynamic";

export default async function AdminSyncRunsPage() {
  const { configured, items } = await getRecentSyncRuns(30);
  const successCount = items.filter((item) => item.status === "success").length;
  const failedCount = items.filter((item) => item.status === "failed").length;
  const runningCount = items.filter((item) => item.status === "running").length;

  return (
    <AdminShell
      active="sync-runs"
      eyebrow="Admin / Sync Runs"
      title="最近同步记录"
      description="这里展示最近的同步执行结果。第一版重点是帮助你快速定位某个仓库是否入队、是否拉到 docs/、以及失败时的报错信息。"
    >
      {!configured ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm leading-7 text-amber-900">
          `DATABASE_URL` 还没有配置，当前无法读取同步记录。
        </section>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <p className="text-sm font-medium text-slate-500">最近记录数</p>
              <p className="mt-3 text-3xl font-semibold text-slate-950">
                {items.length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <p className="text-sm font-medium text-slate-500">成功</p>
              <p className="mt-3 text-3xl font-semibold text-emerald-600">
                {successCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <p className="text-sm font-medium text-slate-500">失败</p>
              <p className="mt-3 text-3xl font-semibold text-rose-600">
                {failedCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
              <p className="text-sm font-medium text-slate-500">进行中</p>
              <p className="mt-3 text-3xl font-semibold text-sky-600">
                {runningCount}
              </p>
            </div>
          </section>

          <SyncRunList items={items} />
        </>
      )}
    </AdminShell>
  );
}
