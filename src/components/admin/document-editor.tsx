"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

type DocumentEditorProps = {
  repoKey: string;
  repositoryFullName: string;
  sourcePath: string;
  initialSha: string;
  initialContent: string;
  trackedBranch: string;
};

type FeedbackState = {
  type: "idle" | "success" | "error";
  message: string;
};

function feedbackClassName(type: FeedbackState["type"]) {
  if (type === "success") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (type === "error") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }
  return "border-slate-200 bg-slate-50 text-slate-600";
}

export function DocumentEditor({
  repoKey,
  repositoryFullName,
  sourcePath,
  initialSha,
  initialContent,
  trackedBranch,
}: DocumentEditorProps) {
  const [content, setContent] = useState(initialContent);
  const [sha, setSha] = useState(initialSha);
  const [isSaving, startSaving] = useTransition();
  const [feedback, setFeedback] = useState<FeedbackState>({
    type: "idle",
    message: "可直接编辑 markdown 内容，保存后会提交到 GitHub 并自动触发同步。",
  });

  function handleSave() {
    startSaving(async () => {
      const response = await fetch("/api/admin/repos/content", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          repoKey,
          sourcePath,
          content,
          sha,
          message: `docs: update ${sourcePath} via MRDH editor`,
        }),
      });

      const result = (await response.json()) as {
        ok: boolean;
        error?: string;
        commitSha?: string;
      };

      if (!response.ok || !result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "保存失败，请稍后重试。",
        });
        return;
      }

      if (result.commitSha) {
        setSha(result.commitSha);
      }

      setFeedback({
        type: "success",
        message: "保存成功，已提交到仓库并触发同步。刷新文档页后可查看最新内容。",
      });
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">在线编辑</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-950">{sourcePath}</h2>
          <p className="mt-2 text-sm text-slate-600">
            仓库 {repositoryFullName} · 分支 <span className="font-mono">{trackedBranch}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/p/${repoKey}`}
            className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            返回文档页
          </Link>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="inline-flex h-10 items-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? "保存中..." : "保存并同步"}
          </button>
        </div>
      </div>

      <div className={`mt-5 rounded-xl border px-4 py-3 text-sm ${feedbackClassName(feedback.type)}`}>
        {feedback.message}
      </div>

      <label className="mt-5 grid gap-2">
        <span className="text-sm font-medium text-slate-700">Markdown 内容</span>
        <textarea
          value={content}
          onChange={(event) => {
            setContent(event.target.value);
          }}
          className="min-h-[480px] w-full rounded-xl border border-slate-300 bg-white p-4 font-mono text-sm text-slate-900 outline-none transition focus:border-slate-900"
          spellCheck={false}
        />
      </label>
    </section>
  );
}
