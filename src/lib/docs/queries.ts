import "server-only";

import { and, asc, eq } from "drizzle-orm";

import { getDb } from "../db/client";
import { documents, repositories } from "../db/schema";

export type DocsRepository = {
  id: number;
  installationId: number;
  owner: string;
  name: string;
  fullName: string;
  repoKey: string;
  trackedBranch: string;
  docsPath: string;
  lastSyncedAt: Date | null;
  lastSyncedCommit: string | null;
};

export type DocsDocumentSummary = {
  id: number;
  slug: string;
  title: string;
  summary: string | null;
  sourcePath: string;
  updatedAt: Date;
};

export type DocsDocumentDetail = DocsDocumentSummary & {
  bodyHtml: string;
  bodyMd: string;
  tocJson: Array<Record<string, unknown>>;
  frontmatterJson: Record<string, unknown>;
};

export async function getDocsRepositoryByKey(repoKey: string) {
  const db = getDb();
  const [repository] = await db
    .select({
      id: repositories.id,
      installationId: repositories.installationId,
      owner: repositories.owner,
      name: repositories.name,
      fullName: repositories.fullName,
      repoKey: repositories.repoKey,
      trackedBranch: repositories.trackedBranch,
      docsPath: repositories.docsPath,
      lastSyncedAt: repositories.lastSyncedAt,
      lastSyncedCommit: repositories.lastSyncedCommit,
    })
    .from(repositories)
    .where(and(eq(repositories.repoKey, repoKey), eq(repositories.enabled, true)))
    .limit(1);

  return repository ?? null;
}

export async function getRepositoryDocuments(repositoryId: number) {
  const db = getDb();
  return db
    .select({
      id: documents.id,
      slug: documents.slug,
      title: documents.title,
      summary: documents.summary,
      sourcePath: documents.sourcePath,
      updatedAt: documents.updatedAt,
    })
    .from(documents)
    .where(
      and(eq(documents.repositoryId, repositoryId), eq(documents.status, "active")),
    )
    .orderBy(asc(documents.sourcePath));
}

export async function getRepositoryDocumentBySlug(
  repositoryId: number,
  slug: string,
) {
  const db = getDb();
  const [document] = await db
    .select({
      id: documents.id,
      slug: documents.slug,
      title: documents.title,
      summary: documents.summary,
      sourcePath: documents.sourcePath,
      updatedAt: documents.updatedAt,
      bodyHtml: documents.bodyHtml,
      bodyMd: documents.bodyMd,
      tocJson: documents.tocJson,
      frontmatterJson: documents.frontmatterJson,
    })
    .from(documents)
    .where(
      and(
        eq(documents.repositoryId, repositoryId),
        eq(documents.slug, slug),
        eq(documents.status, "active"),
      ),
    )
    .limit(1);

  return document ?? null;
}
