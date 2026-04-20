import Link from "next/link";

import type { AdminSyncRunItem } from "@/lib/admin/queries";

type SyncRunListProps = {
  items: AdminSyncRunItem[];
};

function formatDateTime(value: Date | null) {
  if (!value) {
    return "未开始";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function shortenSha(value: string | null) {
  if (!value) {
    return "-";
  }

  return value.slice(0, 12);
}

function statusClassName(status: AdminSyncRunItem["status"]) {
  if (status === "success") {
    return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200";
  }

  if (status === "failed") {
    return "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200";
  }

  if (status === "running") {
    return "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200";
  }

  if (status === "partial_success") {
    return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200";
  }

  return "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200";
}

export function SyncRunList({ items }: SyncRunListProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
        <p className="text-base font-medium text-slate-900">最近还没有同步记录</p>
        <p className="mt-2 text-sm leading-7 text-slate-600">
          先去仓库接入页录入一个仓库，然后手动触发一次同步，这里就会开始出现记录。
        </p>
        <div className="mt-5">
          <Link
            href="/admin/repos"
            className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            前往仓库接入页
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <article
          key={item.id}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/admin/repos"
                  className="text-lg font-semibold text-slate-950 transition hover:text-slate-700"
                >
                  {item.repositoryFullName}
                </Link>
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClassName(
                    item.status,
                  )}`}
                >
                  {item.status}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                  {item.triggerType}
                </span>
              </div>
              <div className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                    Branch
                  </p>
                  <p className="mt-1 font-medium text-slate-800">
                    {item.targetBranch}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                    Created
                  </p>
                  <p className="mt-1 font-medium text-slate-800">
                    {formatDateTime(item.createdAt)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                    Started / Finished
                  </p>
                  <p className="mt-1 font-medium text-slate-800">
                    {formatDateTime(item.startedAt)} / {formatDateTime(item.finishedAt)}
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                    Request ID
                  </p>
                  <p className="mt-1 break-all font-mono text-xs text-slate-700">
                    {item.requestId ?? "-"}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid min-w-[240px] grid-cols-3 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                  Docs
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {item.changedDocsCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                  Assets
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {item.changedAssetsCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                  Deleted
                </p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {item.deletedDocsCount}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-4 border-t border-slate-200 pt-5 text-sm text-slate-600 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                Commit Range
              </p>
              <p className="mt-2 font-mono text-xs text-slate-700">
                {shortenSha(item.beforeSha)} → {shortenSha(item.afterSha)}
              </p>
              {item.errorMessage ? (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
                  {item.errorMessage}
                </div>
              ) : null}
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                Repo Key
              </p>
              <p className="mt-2 font-mono text-xs text-slate-700">{item.repoKey}</p>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
