import { notFound } from "next/navigation";

import {
  DocumentArticle,
  DocumentShell,
  RepositoryLanding,
} from "@/components/docs/document-shell";
import {
  getDocumentDisplayLabel,
  resolveDocsDisplayMode,
} from "@/lib/docs/display";
import { buildDocsNavigation } from "@/lib/docs/navigation";
import { rewriteDocumentHtml } from "@/lib/docs/rewrite";
import {
  getDocsRepositoryByKey,
  getRepositoryDocumentBySlug,
  getRepositoryDocuments,
} from "@/lib/docs/queries";

type PageProps = {
  params: Promise<{
    repoKey: string;
    slug?: string[];
  }>;
  searchParams: Promise<{
    display?: string | string[];
  }>;
};

export const dynamic = "force-dynamic";

function normalizeSlug(segments?: string[]) {
  if (!segments || segments.length === 0) {
    return "/";
  }

  return `/${segments
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })
    .join("/")}`;
}

export default async function RepositoryDocumentPage({
  params,
  searchParams,
}: PageProps) {
  const [{ repoKey, slug }, query] = await Promise.all([params, searchParams]);
  const repository = await getDocsRepositoryByKey(repoKey);
  const displayMode = resolveDocsDisplayMode(query.display);

  if (!repository) {
    notFound();
  }

  const documents = await getRepositoryDocuments(repository.id);

  if (documents.length === 0) {
    notFound();
  }

  const navigation = buildDocsNavigation(documents, repository.docsPath);
  const targetSlug = normalizeSlug(slug);

  if (targetSlug === "/") {
    const rootDocument = documents.find((document) => document.slug === "/");

    if (!rootDocument) {
      return (
        <DocumentShell
          repository={repository}
          navigation={navigation}
          displayMode={displayMode}
        >
          <RepositoryLanding
            repository={repository}
            documents={documents}
            displayMode={displayMode}
          />
        </DocumentShell>
      );
    }
  }

  const document = await getRepositoryDocumentBySlug(repository.id, targetSlug);

  if (!document) {
    if (targetSlug === "/") {
      return (
        <DocumentShell
          repository={repository}
          navigation={navigation}
          displayMode={displayMode}
        >
          <RepositoryLanding
            repository={repository}
            documents={documents}
            displayMode={displayMode}
          />
        </DocumentShell>
      );
    }

    notFound();
  }

  const slugBySourcePath = new Map(
    documents.map((item) => [item.sourcePath, item.slug]),
  );
  const rewrittenHtml = rewriteDocumentHtml(document.bodyHtml, {
    repoKey: repository.repoKey,
    docsPath: repository.docsPath,
    sourcePath: document.sourcePath,
    displayMode,
    documentSlugBySourcePath: slugBySourcePath,
  });
  const displayTitle = getDocumentDisplayLabel(
    document,
    repository.docsPath,
    displayMode,
  );
  const toc = Array.isArray(document.tocJson)
    ? document.tocJson.map((item) => ({
        depth: typeof item.depth === "number" ? item.depth : undefined,
        text: typeof item.text === "string" ? item.text : undefined,
        slug: typeof item.slug === "string" ? item.slug : undefined,
      }))
    : [];

  return (
    <DocumentShell
      repository={repository}
      navigation={navigation}
      displayMode={displayMode}
      activeSlug={document.slug}
    >
      <DocumentArticle
        title={document.title}
        displayTitle={displayTitle}
        displayMode={displayMode}
        summary={document.summary}
        repoKey={repository.repoKey}
        sourcePath={document.sourcePath}
        html={rewrittenHtml}
        toc={toc}
      />
    </DocumentShell>
  );
}
