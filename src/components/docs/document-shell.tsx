import Link from "next/link";

import { DocsNavigationTree } from "@/components/docs/docs-navigation-tree";
import { buildRepositoryDocumentHref } from "@/lib/docs/paths";
import {
  getDocumentDisplayLabel,
  type DocsDisplayMode,
} from "@/lib/docs/display";
import type { DocsNavigationNode } from "@/lib/docs/navigation";
import type { DocsDocumentSummary, DocsRepository } from "@/lib/docs/queries";

type DocumentShellProps = {
  repository: DocsRepository;
  navigation: DocsNavigationNode[];
  displayMode: DocsDisplayMode;
  activeSlug?: string;
  children: React.ReactNode;
};

export function DocumentShell({
  repository,
  navigation,
  displayMode,
  activeSlug,
  children,
}: DocumentShellProps) {
  const currentSlug = activeSlug ?? "/";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1440px] flex-col gap-6 px-6 py-8 lg:px-10">
      <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
              <Link
                href="/"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 transition hover:bg-white"
              >
                MRDH
              </Link>
              <span>/</span>
              <Link
                href="/admin/repos"
                className="font-medium text-slate-600 transition hover:text-slate-950"
              >
                仓库管理
              </Link>
              <span>/</span>
              <span>{repository.fullName}</span>
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">
              {repository.fullName}
            </h1>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              分支 <span className="font-mono">{repository.trackedBranch}</span>，
              文档目录 <span className="font-mono">{repository.docsPath}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <div className="inline-flex rounded-xl border border-slate-300 bg-slate-50 p-1">
              <Link
                href={buildRepositoryDocumentHref(repository.repoKey, currentSlug, {
                  displayMode: "title",
                })}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  displayMode === "title"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-white hover:text-slate-950"
                }`}
              >
                标题
              </Link>
              <Link
                href={buildRepositoryDocumentHref(repository.repoKey, currentSlug, {
                  displayMode: "file",
                })}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  displayMode === "file"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-white hover:text-slate-950"
                }`}
              >
                文件名
              </Link>
            </div>
            <span className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-700">
              repoKey: <span className="font-mono">{repository.repoKey}</span>
            </span>
            {repository.lastSyncedAt ? (
              <span className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-700">
                最近同步 {new Intl.DateTimeFormat("zh-CN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(repository.lastSyncedAt))}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="border-b border-slate-200 pb-4">
            <p className="text-sm font-medium text-slate-500">文档导航</p>
            <p className="mt-1 text-sm text-slate-600">
              文件夹节点支持折叠，当前路径会自动展开，可切换标题或文件名视图。
            </p>
          </div>
          <div className="mt-4 max-h-[calc(100vh-220px)] overflow-auto pr-2">
            <DocsNavigationTree
              key={`${repository.repoKey}:${activeSlug ?? "__root__"}:${displayMode}`}
              nodes={navigation}
              repoKey={repository.repoKey}
              displayMode={displayMode}
              activeSlug={activeSlug}
            />
          </div>
        </aside>
        {children}
      </section>
    </main>
  );
}

export function RepositoryLanding({
  repository,
  documents,
  displayMode,
}: {
  repository: DocsRepository;
  documents: DocsDocumentSummary[];
  displayMode: DocsDisplayMode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-sm font-medium text-slate-500">文档首页</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-950">
            这个仓库已经同步了 {documents.length} 篇文档
          </h2>
        </div>
        <Link
          href="/admin/sync-runs"
          className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          查看同步日志
        </Link>
      </div>

      <div className="mt-6 grid gap-4">
        {documents.map((document) => (
          <article
            key={document.id}
            className="rounded-xl border border-slate-200 bg-slate-50 p-5"
          >
            <Link
              href={buildRepositoryDocumentHref(repository.repoKey, document.slug, {
                displayMode,
              })}
              className="text-lg font-semibold text-slate-950 transition hover:text-sky-700"
            >
              {getDocumentDisplayLabel(document, repository.docsPath, displayMode)}
            </Link>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              {document.summary ?? "暂无摘要"}
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
              <span className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono">
                {document.sourcePath}
              </span>
              <span>
                更新于{" "}
                {new Intl.DateTimeFormat("zh-CN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(document.updatedAt))}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function DocumentArticle({
  title,
  displayTitle,
  displayMode,
  summary,
  repoKey,
  sourcePath,
  html,
  toc,
}: {
  title: string;
  displayTitle: string;
  displayMode: DocsDisplayMode;
  summary: string | null;
  repoKey: string;
  sourcePath: string;
  html: string;
  toc: Array<{ depth?: number; text?: string; slug?: string }>;
}) {
  return (
    <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px]">
      <article className="rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="border-b border-slate-200 pb-6">
          <p className="text-sm font-medium text-slate-500">当前文档</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
            {displayTitle}
          </h2>
          {displayMode === "file" && title !== displayTitle ? (
            <p className="mt-3 text-sm leading-7 text-slate-500">
              Markdown 标题：{title}
            </p>
          ) : null}
          {summary ? (
            <p className="mt-3 max-w-3xl text-base leading-8 text-slate-600">
              {summary}
            </p>
          ) : null}
          <div className="mt-4 inline-flex rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600">
            {sourcePath}
          </div>
          <div className="mt-3">
            <Link
              href={`/admin/repos/edit?repoKey=${encodeURIComponent(repoKey)}&sourcePath=${encodeURIComponent(sourcePath)}`}
              className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              编辑此文档
            </Link>
          </div>
        </div>
        <div
          className="doc-content mt-8"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </article>

      <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <p className="text-sm font-medium text-slate-500">文档目录</p>
        {toc.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">当前文档没有可用目录。</p>
        ) : (
          <div className="mt-4 space-y-1">
            {toc.map((item, index) => (
              <a
                key={`${item.slug ?? "toc"}-${index}`}
                href={item.slug ? `#${item.slug}` : undefined}
                className="block rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
                style={{ paddingLeft: `${0.75 + Math.max((item.depth ?? 2) - 2, 0) * 0.9}rem` }}
              >
                {item.text ?? "Untitled"}
              </a>
            ))}
          </div>
        )}
      </aside>
    </section>
  );
}
