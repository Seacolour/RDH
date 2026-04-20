import { notFound } from "next/navigation";

import { AdminShell } from "@/components/admin/admin-shell";
import { DocumentEditor } from "@/components/admin/document-editor";
import {
  getRepositoryMarkdownFile,
  resolveEditableMarkdownPath,
} from "@/lib/admin/repository-content";
import { getDocsRepositoryByKey } from "@/lib/docs/queries";

type PageProps = {
  searchParams: Promise<{
    repoKey?: string;
    sourcePath?: string;
  }>;
};

export const dynamic = "force-dynamic";

export default async function EditRepositoryDocumentPage({ searchParams }: PageProps) {
  const { repoKey = "", sourcePath = "" } = await searchParams;
  if (!repoKey || !sourcePath) {
    notFound();
  }

  const repository = await getDocsRepositoryByKey(repoKey);
  if (!repository) {
    notFound();
  }

  const normalizedSourcePath = resolveEditableMarkdownPath(
    sourcePath,
    repository.docsPath,
  );
  if (!normalizedSourcePath) {
    notFound();
  }

  let file;
  try {
    file = await getRepositoryMarkdownFile(repository, normalizedSourcePath);
  } catch {
    notFound();
  }

  return (
    <AdminShell
      active="repos"
      eyebrow="Admin / Repositories / Edit"
      title="编辑仓库文档"
      description="直接编辑仓库 docs 目录下的 markdown 文件。保存时会提交到 GitHub 并自动触发 MRDH 同步任务。"
    >
      <DocumentEditor
        repoKey={repository.repoKey}
        repositoryFullName={repository.fullName}
        sourcePath={file.sourcePath}
        initialSha={file.sha}
        initialContent={file.content}
        trackedBranch={repository.trackedBranch}
      />
    </AdminShell>
  );
}
