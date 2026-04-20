"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import {
  FIXED_GITHUB_INSTALLATION_ID,
  FIXED_GITHUB_OWNER,
} from "@/lib/admin/repository-defaults";

type RepositoryConsoleProps = {
  repositories: Array<{
    id: number;
    githubRepoId: number;
    installationId: number;
    owner: string;
    name: string;
    fullName: string;
    repoKey: string;
    defaultBranch: string;
    trackedBranch: string;
    docsPath: string;
    enabled: boolean;
    lastSyncedCommit: string | null;
    lastSyncedAt: string | null;
    updatedAt: string;
  }>;
  availableRepositories: Array<{
    id: number;
    name: string;
    owner: string;
    fullName: string;
    defaultBranch: string;
    private: boolean;
  }>;
  availableRepositoriesConfigured: boolean;
  availableRepositoriesError: string | null;
};

type FeedbackState =
  | {
      type: "idle";
      message: string;
    }
  | {
      type: "success" | "error";
      message: string;
    };

type BranchOption = {
  name: string;
  protected: boolean;
  isDefault: boolean;
};

function formatDateTime(value: string | null) {
  if (!value) {
    return "未同步";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function shortenCommit(value: string | null) {
  if (!value) {
    return "尚未产生 commit 记录";
  }

  return value.slice(0, 12);
}

function feedbackClassName(type: FeedbackState["type"]) {
  if (type === "success") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (type === "error") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }

  return "border-slate-200 bg-slate-50 text-slate-600";
}

export function RepositoryConsole({
  repositories,
  availableRepositories,
  availableRepositoriesConfigured,
  availableRepositoriesError,
}: RepositoryConsoleProps) {
  const router = useRouter();
  const [isSubmitting, startSubmitting] = useTransition();
  const [isSyncing, startSyncing] = useTransition();
  const [isRefreshingCatalog, startRefreshingCatalog] = useTransition();
  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [syncingRepositoryId, setSyncingRepositoryId] = useState<number | null>(
    null,
  );
  const [feedback, setFeedback] = useState<FeedbackState>({
    type: "idle",
    message:
      "优先从可访问仓库列表中选择目标仓库和分支，保存后即可写入数据库并继续同步。",
  });
  const [selectedRepositoryName, setSelectedRepositoryName] = useState("");
  const [detectedDefaultBranch, setDetectedDefaultBranch] = useState("");
  const [selectedTrackedBranch, setSelectedTrackedBranch] = useState("");
  const [branchOptions, setBranchOptions] = useState<BranchOption[]>([]);
  const [branchStatus, setBranchStatus] = useState<
    "idle" | "loading" | "ready" | "error"
  >("idle");
  const [branchError, setBranchError] = useState<string | null>(null);
  const branchRequestIdRef = useRef(0);

  const configuredRepoNames = new Set(
    repositories.map((repository) => repository.name.toLowerCase()),
  );
  const selectedRepository =
    availableRepositories.find(
      (repository) => repository.name === selectedRepositoryName,
    ) ?? null;

  async function loadRepositoryBranches(repositoryName: string) {
    const repository = availableRepositories.find(
      (item) => item.name === repositoryName,
    );

    if (!repository) {
      branchRequestIdRef.current += 1;
      setDetectedDefaultBranch("");
      setSelectedTrackedBranch("");
      setBranchOptions([]);
      setBranchStatus("idle");
      setBranchError(null);
      return;
    }

    const requestId = branchRequestIdRef.current + 1;
    branchRequestIdRef.current = requestId;

    setDetectedDefaultBranch(repository.defaultBranch);
    setSelectedTrackedBranch(repository.defaultBranch);
    setBranchOptions([]);
    setBranchStatus("loading");
    setBranchError(null);

    try {
      const response = await fetch(
        `/api/admin/repo-branches?repo=${encodeURIComponent(repository.name)}`,
      );
      const result = (await response.json()) as {
        ok: boolean;
        error?: string;
        repository?: {
          defaultBranch?: string;
        };
        branches?: BranchOption[];
      };

      if (branchRequestIdRef.current !== requestId) {
        return;
      }

      if (!response.ok || !result.ok) {
        throw new Error(result.error ?? "拉取分支列表失败。");
      }

      const nextDefaultBranch =
        result.repository?.defaultBranch ?? repository.defaultBranch;
      const nextBranchOptions =
        Array.isArray(result.branches) && result.branches.length > 0
          ? result.branches
          : [
              {
                name: nextDefaultBranch,
                protected: false,
                isDefault: true,
              },
            ];

      setDetectedDefaultBranch(nextDefaultBranch);
      setBranchOptions(nextBranchOptions);
      setSelectedTrackedBranch(nextDefaultBranch);
      setBranchStatus("ready");
    } catch (error) {
      if (branchRequestIdRef.current !== requestId) {
        return;
      }

      setBranchOptions([]);
      setBranchStatus("error");
      setBranchError(
        error instanceof Error ? error.message : "拉取分支列表时发生未知错误。",
      );
    }
  }

  async function submitRepository(formData: FormData, form: HTMLFormElement) {
    const payload = {
      name: String(formData.get("name") ?? "").trim(),
      trackedBranch: String(formData.get("trackedBranch") ?? "").trim() || undefined,
      docsPath: String(formData.get("docsPath") ?? "").trim() || "docs",
      repoKey: String(formData.get("repoKey") ?? "").trim() || undefined,
      enabled: formData.get("enabled") === "on",
    };

    const response = await fetch("/api/admin/repos", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const result = (await response.json()) as {
      ok: boolean;
      error?: string;
      item?: { id?: number; fullName?: string; repoKey?: string };
    };

    if (!response.ok || !result.ok) {
      setFeedback({
        type: "error",
        message: result.error ?? "仓库接入失败，请检查输入内容。",
      });
      return;
    }

    form.reset();
    setSelectedRepositoryName("");
    setDetectedDefaultBranch("");
    setSelectedTrackedBranch("");
    setBranchOptions([]);
    setBranchStatus("idle");
    setBranchError(null);
    const createdRepositoryId = result.item?.id;

    if (!createdRepositoryId) {
      setFeedback({
        type: "success",
        message: `仓库 ${result.item?.fullName ?? ""} 已写入配置。`,
      });
      setCreateDialogOpen(false);
      router.refresh();
      return;
    }

    setSyncingRepositoryId(createdRepositoryId);
    const syncResponse = await fetch(`/api/admin/repos/${createdRepositoryId}/sync`, {
      method: "POST",
    });
    const syncResult = (await syncResponse.json()) as {
      ok: boolean;
      error?: string;
      repository?: { fullName?: string };
    };
    setSyncingRepositoryId(null);

    if (!syncResponse.ok || !syncResult.ok) {
      setFeedback({
        type: "error",
        message: `仓库 ${result.item?.fullName ?? ""} 已保存，但自动触发同步失败：${
          syncResult.error ?? "请手动点击立即同步。"
        }`,
      });
      setCreateDialogOpen(false);
      router.refresh();
      return;
    }

    setFeedback({
      type: "success",
      message: `${syncResult.repository?.fullName ?? result.item?.fullName ?? "仓库"} 已自动进入同步队列。`,
    });
    setCreateDialogOpen(false);
    router.refresh();
  }

  function handleCreateRepository(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    startSubmitting(() => {
      void submitRepository(formData, form);
    });
  }

  async function triggerSync(repositoryId: number) {
    const response = await fetch(`/api/admin/repos/${repositoryId}/sync`, {
      method: "POST",
    });

    const result = (await response.json()) as {
      ok: boolean;
      error?: string;
      repository?: { fullName?: string };
      requestId?: string;
    };

    if (!response.ok || !result.ok) {
      setFeedback({
        type: "error",
        message: result.error ?? "同步任务入队失败。",
      });
      return;
    }

    setFeedback({
      type: "success",
      message: `${result.repository?.fullName ?? "仓库"} 已进入同步队列，请到同步记录页查看执行结果。`,
    });
    router.refresh();
  }

  return (
    <section className="grid gap-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">已接入仓库</h2>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              当前共 {repositories.length} 个仓库。你可以直接在这里手动触发同步，结果会记录到同步日志里。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCreateDialogOpen(true);
              }}
              className="inline-flex h-10 items-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              新增仓库
            </button>
            <button
              type="button"
              disabled={isRefreshingCatalog}
              onClick={() => {
                startRefreshingCatalog(() => {
                  router.refresh();
                });
              }}
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isRefreshingCatalog ? "刷新中..." : "刷新仓库列表"}
            </button>
            <Link
              href="/admin/sync-runs"
              className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              查看同步记录
            </Link>
          </div>
        </div>

        {repositories.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center">
            <p className="text-base font-medium text-slate-900">还没有接入仓库</p>
            <p className="mt-2 text-sm leading-7 text-slate-600">
              点击右上角“新增仓库”完成接入，保存后即可在列表中触发同步。
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                  <th className="border-b border-slate-200 px-4 py-3">仓库</th>
                  <th className="border-b border-slate-200 px-4 py-3">分支</th>
                  <th className="border-b border-slate-200 px-4 py-3">Docs</th>
                  <th className="border-b border-slate-200 px-4 py-3">最近同步</th>
                  <th className="border-b border-slate-200 px-4 py-3">状态</th>
                  <th className="border-b border-slate-200 px-4 py-3 text-right">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody>
                {repositories.map((repository) => {
                  const syncing = isSyncing && syncingRepositoryId === repository.id;

                  return (
                    <tr key={repository.id} className="align-top">
                      <td className="border-b border-slate-200 px-4 py-4">
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-950">
                            {repository.fullName}
                          </p>
                          <p className="font-mono text-xs text-slate-500">
                            repoKey: {repository.repoKey}
                          </p>
                          <p className="font-mono text-xs text-slate-500">
                            repoId: {repository.githubRepoId}
                          </p>
                        </div>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-4 text-sm text-slate-700">
                        <div>{repository.trackedBranch}</div>
                        <div className="mt-1 text-xs text-slate-500">
                          default: {repository.defaultBranch}
                        </div>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-4 text-sm text-slate-700">
                        <div className="font-mono text-xs text-slate-600">
                          {repository.docsPath}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          install: {repository.installationId}
                        </div>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-4 text-sm text-slate-700">
                        <div>{formatDateTime(repository.lastSyncedAt)}</div>
                        <div className="mt-1 font-mono text-xs text-slate-500">
                          {shortenCommit(repository.lastSyncedCommit)}
                        </div>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            repository.enabled
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                              : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200"
                          }`}
                        >
                          {repository.enabled ? "已启用" : "已停用"}
                        </span>
                      </td>
                      <td className="border-b border-slate-200 px-4 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          {syncing || !repository.lastSyncedAt ? (
                            <button
                              type="button"
                              disabled
                              title={
                                syncing
                                  ? "当前正在同步，请稍后再浏览文档。"
                                  : "该仓库尚未完成首次同步，暂不可浏览文档。"
                              }
                              className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm font-medium text-slate-400"
                            >
                              浏览文档
                            </button>
                          ) : (
                            <Link
                              href={`/p/${repository.repoKey}`}
                              className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              浏览文档
                            </Link>
                          )}
                          <button
                            type="button"
                            disabled={syncing}
                            onClick={() => {
                              setSyncingRepositoryId(repository.id);
                              startSyncing(() => {
                                void triggerSync(repository.id).finally(() => {
                                  setSyncingRepositoryId(null);
                                });
                              });
                            }}
                            className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {syncing ? "同步中..." : "立即同步"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isCreateDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/45 p-4 sm:p-8">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-950">新增仓库</h2>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  当前接入流程会固定写入团队内部 GitHub App 安装和组织信息，并自动拉取你当前可访问到的仓库和分支。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreateDialogOpen(false);
                }}
                className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                关闭
              </button>
            </div>

            <form className="mt-6 grid gap-4" onSubmit={handleCreateRepository}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-sm font-medium text-slate-700">Installation ID</p>
              <p className="mt-2 font-mono text-sm text-slate-950">
                {FIXED_GITHUB_INSTALLATION_ID}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-sm font-medium text-slate-700">Owner</p>
              <p className="mt-2 font-mono text-sm text-slate-950">
                {FIXED_GITHUB_OWNER}
              </p>
            </div>
          </div>

          {availableRepositories.length > 0 ? (
            <label className="grid gap-2">
              <span className="text-sm font-medium text-slate-700">Repository</span>
              <select
                name="name"
                required
                value={selectedRepositoryName}
                onChange={(event) => {
                  const nextRepositoryName = event.target.value;

                  setSelectedRepositoryName(nextRepositoryName);
                  void loadRepositoryBranches(nextRepositoryName);
                }}
                className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-slate-900"
              >
                <option value="">请选择一个可访问仓库</option>
                {availableRepositories.map((repository) => (
                  <option key={repository.id} value={repository.name}>
                    {repository.fullName}
                    {configuredRepoNames.has(repository.name.toLowerCase())
                      ? "（已接入）"
                      : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="grid gap-2">
              <span className="text-sm font-medium text-slate-700">Repository</span>
              <input
                name="name"
                required
                className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-slate-900"
                placeholder="例如 Pebble-web"
              />
            </label>
          )}

          <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-800">
            GitHub Repo ID 会在保存时自动向 GitHub 查询并写入，无需手动填写。
            {availableRepositories.length > 0
              ? ` 当前检测到 ${availableRepositories.length} 个可访问仓库。`
              : ""}
          </div>

          {!availableRepositoriesConfigured || availableRepositoriesError ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
              {availableRepositoriesError ??
                "GitHub App 还没有准备好，可访问仓库列表暂时不可用。"}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-sm font-medium text-slate-700">Default Branch</p>
              <p className="mt-2 font-mono text-sm text-slate-950">
                {detectedDefaultBranch || "选择仓库后自动带出"}
              </p>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-slate-700">
                Tracked Branch
              </span>
              {selectedRepository ? (
                branchStatus === "error" ? (
                  <input
                    name="trackedBranch"
                    required
                    value={selectedTrackedBranch}
                    onChange={(event) => {
                      setSelectedTrackedBranch(event.target.value);
                    }}
                    className="h-11 rounded-lg border border-rose-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-rose-500"
                    placeholder={detectedDefaultBranch || "例如 main"}
                  />
                ) : (
                  <select
                    name="trackedBranch"
                    required
                    value={selectedTrackedBranch}
                    onChange={(event) => {
                      setSelectedTrackedBranch(event.target.value);
                    }}
                    disabled={branchStatus === "loading"}
                    className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-slate-900 disabled:cursor-not-allowed disabled:bg-slate-50"
                  >
                    {branchStatus === "loading" ? (
                      <option value={selectedTrackedBranch || detectedDefaultBranch}>
                        正在拉取分支列表...
                      </option>
                    ) : null}
                    {branchOptions.map((branch) => (
                      <option key={branch.name} value={branch.name}>
                        {branch.name}
                        {branch.isDefault ? "（默认）" : ""}
                        {branch.protected ? " · protected" : ""}
                      </option>
                    ))}
                  </select>
                )
              ) : (
                <input
                  name="trackedBranch"
                  disabled={availableRepositories.length > 0}
                  className="h-11 rounded-lg border border-slate-300 bg-slate-50 px-3 text-sm text-slate-500 outline-none transition"
                  placeholder="先选择仓库后自动拉取分支"
                />
              )}
            </label>
          </div>

          {branchError ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
              分支列表拉取失败，已回退为手动输入模式。原始错误：{branchError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2">
              <span className="text-sm font-medium text-slate-700">Docs Path</span>
              <input
                name="docsPath"
                defaultValue="docs"
                className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-slate-900"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium text-slate-700">Repo Key</span>
              <input
                name="repoKey"
                className="h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-slate-900"
                placeholder="可留空自动生成"
              />
            </label>
          </div>

          <label className="mt-1 inline-flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <input
              name="enabled"
              type="checkbox"
              defaultChecked
              className="h-4 w-4 rounded border-slate-300 text-slate-900"
            />
            接入后立即启用
          </label>

          <div
            className={`rounded-xl border px-4 py-3 text-sm leading-6 ${feedbackClassName(
              feedback.type,
            )}`}
          >
            {feedback.message}
          </div>

          <button
            type="submit"
            disabled={
              isSubmitting ||
              (availableRepositories.length > 0 && selectedRepository === null) ||
              branchStatus === "loading"
            }
            className="inline-flex h-11 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "正在写入仓库配置..." : "保存仓库配置"}
          </button>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
