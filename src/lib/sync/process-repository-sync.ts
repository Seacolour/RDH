import { createHash } from "node:crypto";
import { extname } from "node:path";

import { and, eq, inArray } from "drizzle-orm";

import { getDb } from "../db/client";
import {
  documentAssets,
  documents,
  repositories,
  syncRuns,
  type Repository,
} from "../db/schema";
import {
  getInstallationDetails,
  getInstallationOctokit,
  hasContentsReadPermission,
} from "../github/app";
import { renderMarkdownDocument } from "../markdown/render";
import type { RepositorySyncJobPayload } from "../queue/repository-sync";

type GitTreeEntry = {
  path?: string;
  sha?: string;
  size?: number;
  type?: "blob" | "tree" | "commit";
};

type ProcessedMarkdownDocument = {
  sourcePath: string;
  slug: string;
  title: string;
  summary: string | null;
  frontmatterJson: Record<string, unknown>;
  bodyMd: string;
  bodyHtml: string;
  tocJson: Array<Record<string, unknown>>;
  searchText: string;
  blobSha: string;
  contentHash: string;
};

type ProcessedAsset = {
  sourcePath: string;
  assetType: "image" | "pdf" | "other";
  mimeType: string | null;
  blobSha: string | null;
  sizeBytes: number | null;
};

type RepositorySnapshot = {
  branch: string;
  latestCommitSha: string;
  markdownDocuments: ProcessedMarkdownDocument[];
  assets: ProcessedAsset[];
};

function collapseWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function normalizeDocsPath(docsPath: string) {
  return docsPath.replace(/^\/+|\/+$/g, "") || "docs";
}

function extractBranchName(ref: string) {
  return ref.replace(/^refs\/heads\//, "");
}

function isMarkdownPath(filePath: string) {
  return /\.(md|mdx)$/i.test(filePath);
}

function buildRelativeDocsPath(sourcePath: string, docsPath: string) {
  return sourcePath.slice(docsPath.length).replace(/^\/+/, "");
}

function humanizeSlugPart(value: string) {
  return value
    .split(/[-_]/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function buildDocumentSlug(sourcePath: string, docsPath: string) {
  const relativePath = buildRelativeDocsPath(sourcePath, docsPath);
  const withoutExtension = relativePath.replace(/\.(md|mdx)$/i, "");
  const parts = withoutExtension.split("/").filter(Boolean);

  if (parts.at(-1)?.toLowerCase() === "index") {
    parts.pop();
  }

  return parts.length > 0 ? `/${parts.join("/")}` : "/";
}

function sanitizeJsonValue(value: unknown): unknown {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => {
      const sanitized = sanitizeJsonValue(item);
      return sanitized === undefined ? null : sanitized;
    });
  }

  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).flatMap(([key, item]) => {
        const sanitized = sanitizeJsonValue(item);
        return sanitized === undefined ? [] : [[key, sanitized]];
      }),
    );
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  return String(value);
}

function stripMarkdown(markdown: string) {
  return collapseWhitespace(
    markdown
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`[^`]*`/g, " ")
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, " $1 ")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, " $1 ")
      .replace(/^>\s*/gm, "")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/[*_~>-]/g, " ")
      .replace(/\r?\n/g, " "),
  );
}

function buildDocumentTitle(
  frontmatter: Record<string, unknown>,
  headings: Array<{ text: string }>,
  sourcePath: string,
  docsPath: string,
) {
  const explicitTitle =
    typeof frontmatter.title === "string" ? frontmatter.title.trim() : "";

  if (explicitTitle) {
    return explicitTitle;
  }

  const firstHeading = headings.at(0)?.text.trim();
  if (firstHeading) {
    return firstHeading;
  }

  const relativePath = buildRelativeDocsPath(sourcePath, docsPath);
  const withoutExtension = relativePath.replace(/\.(md|mdx)$/i, "");
  const parts = withoutExtension.split("/").filter(Boolean);
  const lastPart = parts.at(-1);

  if (!lastPart || lastPart.toLowerCase() === "index") {
    const parentPart = parts.at(-2);
    return humanizeSlugPart(parentPart ?? "Overview");
  }

  return humanizeSlugPart(lastPart);
}

function buildDocumentSummary(
  frontmatter: Record<string, unknown>,
  markdown: string,
) {
  const explicitSummary =
    typeof frontmatter.summary === "string" ? collapseWhitespace(frontmatter.summary) : "";

  if (explicitSummary) {
    return explicitSummary;
  }

  const plainText = stripMarkdown(markdown);
  if (!plainText) {
    return null;
  }

  return plainText.slice(0, 180);
}

function buildContentHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function detectAssetType(sourcePath: string): "image" | "pdf" | "other" {
  const extension = extname(sourcePath).toLowerCase();

  if (extension === ".pdf") {
    return "pdf";
  }

  if (
    [".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".avif", ".bmp"].includes(
      extension,
    )
  ) {
    return "image";
  }

  return "other";
}

function detectMimeType(sourcePath: string) {
  const extension = extname(sourcePath).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".bmp": "image/bmp",
    ".pdf": "application/pdf",
    ".txt": "text/plain; charset=utf-8",
    ".csv": "text/csv; charset=utf-8",
    ".json": "application/json",
    ".yml": "application/yaml",
    ".yaml": "application/yaml",
  };

  return mimeTypes[extension] ?? null;
}

function decodeBlobContent(content: string, encoding: string) {
  if (encoding !== "base64") {
    throw new Error(`Unsupported Git blob encoding: ${encoding}`);
  }

  return Buffer.from(content.replace(/\s/g, ""), "base64").toString("utf8");
}

async function resolveRepository(payload: RepositorySyncJobPayload) {
  const db = getDb();
  const payloadBranch = extractBranchName(payload.ref);

  if (payload.repositoryId) {
    const [repository] = await db
      .select()
      .from(repositories)
      .where(eq(repositories.id, payload.repositoryId))
      .limit(1);

    if (repository) {
      return repository;
    }
  }

  if (payloadBranch) {
    const [byRepoIdAndBranch] = await db
      .select()
      .from(repositories)
      .where(
        and(
          eq(repositories.githubRepoId, payload.githubRepoId),
          eq(repositories.trackedBranch, payloadBranch),
        ),
      )
      .limit(1);

    if (byRepoIdAndBranch) {
      return byRepoIdAndBranch;
    }

    const [byFullNameAndBranch] = await db
      .select()
      .from(repositories)
      .where(
        and(
          eq(repositories.fullName, payload.fullName),
          eq(repositories.trackedBranch, payloadBranch),
        ),
      )
      .limit(1);

    if (byFullNameAndBranch) {
      return byFullNameAndBranch;
    }
  }

  const [byRepoId] = await db
    .select()
    .from(repositories)
    .where(eq(repositories.githubRepoId, payload.githubRepoId))
    .limit(1);

  if (byRepoId) {
    return byRepoId;
  }

  const [byFullName] = await db
    .select()
    .from(repositories)
    .where(eq(repositories.fullName, payload.fullName))
    .limit(1);

  return byFullName;
}

async function fetchRepositorySnapshot(repository: Repository) {
  const installation = await getInstallationDetails(repository.installationId);

  if (!hasContentsReadPermission(installation.permissions)) {
    throw new Error(
      `GitHub App installation ${installation.githubInstallationId} (${installation.accountLogin}) 缺少 contents:read 权限，当前权限为 ${JSON.stringify(
        installation.permissions,
      )}。请在 GitHub App 设置中为 Repository contents 授予只读或读写权限，并在安装页面重新批准权限。`,
    );
  }

  const octokit = await getInstallationOctokit(repository.installationId);
  const branch = repository.trackedBranch;
  const docsPath = normalizeDocsPath(repository.docsPath);

  const branchResponse = await octokit.request(
    "GET /repos/{owner}/{repo}/branches/{branch}",
    {
      owner: repository.owner,
      repo: repository.name,
      branch,
    },
  );

  const latestCommitSha = branchResponse.data.commit.sha;
  const treeSha = branchResponse.data.commit.commit.tree.sha;

  const treeResponse = await octokit.request(
    "GET /repos/{owner}/{repo}/git/trees/{tree_sha}",
    {
      owner: repository.owner,
      repo: repository.name,
      tree_sha: treeSha,
      recursive: "1",
    },
  );

  if (treeResponse.data.truncated) {
    throw new Error(
      `Git tree for ${repository.fullName} is truncated. Narrow the docs scope or switch to paged tree traversal.`,
    );
  }

  const relevantEntries = (treeResponse.data.tree as GitTreeEntry[]).filter(
    (entry) =>
      typeof entry.path === "string" &&
      (entry.path === docsPath || entry.path.startsWith(`${docsPath}/`)),
  );

  const blobEntries = relevantEntries.filter(
    (entry): entry is Required<Pick<GitTreeEntry, "path" | "sha">> &
      GitTreeEntry => entry.type === "blob" && Boolean(entry.path) && Boolean(entry.sha),
  );

  const markdownEntries = blobEntries.filter((entry) => isMarkdownPath(entry.path));
  const assetEntries = blobEntries.filter((entry) => !isMarkdownPath(entry.path));

  const markdownDocuments = await Promise.all(
    markdownEntries.map(async (entry) => {
      const blobResponse = await octokit.request(
        "GET /repos/{owner}/{repo}/git/blobs/{file_sha}",
        {
          owner: repository.owner,
          repo: repository.name,
          file_sha: entry.sha,
        },
      );

      const markdownSource = decodeBlobContent(
        blobResponse.data.content,
        blobResponse.data.encoding,
      );

      const rendered = await renderMarkdownDocument(markdownSource);
      const frontmatterJson = (sanitizeJsonValue(
        rendered.frontmatter,
      ) ?? {}) as Record<string, unknown>;
      const title = buildDocumentTitle(
        frontmatterJson,
        rendered.headings,
        entry.path,
        docsPath,
      );
      const summary = buildDocumentSummary(frontmatterJson, rendered.markdown);
      const searchText = collapseWhitespace(
        [title, summary ?? "", stripMarkdown(rendered.markdown)].join(" "),
      );

      return {
        sourcePath: entry.path,
        slug: buildDocumentSlug(entry.path, docsPath),
        title,
        summary,
        frontmatterJson,
        bodyMd: rendered.markdown,
        bodyHtml: rendered.html,
        tocJson: rendered.headings.map((heading) => ({
          depth: heading.depth,
          text: heading.text,
          slug: heading.slug,
        })),
        searchText,
        blobSha: entry.sha,
        contentHash: buildContentHash(markdownSource),
      } satisfies ProcessedMarkdownDocument;
    }),
  );

  const assets = assetEntries.map((entry) => ({
    sourcePath: entry.path,
    assetType: detectAssetType(entry.path),
    mimeType: detectMimeType(entry.path),
    blobSha: entry.sha ?? null,
    sizeBytes: entry.size ?? null,
  }));

  return {
    branch,
    latestCommitSha,
    markdownDocuments,
    assets,
  } satisfies RepositorySnapshot;
}

export async function processRepositorySyncJob(
  payload: RepositorySyncJobPayload,
) {
  const repository = await resolveRepository(payload);
  const payloadBranch = extractBranchName(payload.ref);

  if (!repository) {
    return {
      status: "skipped" as const,
      reason: `Repository ${payload.fullName} is not configured in the portal yet.`,
    };
  }

  if (!repository.enabled) {
    return {
      status: "skipped" as const,
      reason: `Repository ${repository.fullName} is disabled.`,
    };
  }

  if (payloadBranch && payloadBranch !== repository.trackedBranch) {
    return {
      status: "skipped" as const,
      reason: `Branch ${payloadBranch} is not the tracked branch ${repository.trackedBranch}.`,
    };
  }

  const db = getDb();
  const [syncRun] = await db
    .insert(syncRuns)
    .values({
      repositoryId: repository.id,
      triggerType: payload.trigger,
      requestId: payload.requestId ?? payload.deliveryId,
      beforeSha: payload.beforeSha,
      afterSha: payload.afterSha,
      targetBranch: repository.trackedBranch,
      status: "running",
      startedAt: new Date(),
      createdAt: new Date(),
    })
    .returning({ id: syncRuns.id });

  try {
    const snapshot = await fetchRepositorySnapshot(repository);

    const existingDocuments = await db
      .select({
        id: documents.id,
        sourcePath: documents.sourcePath,
        blobSha: documents.blobSha,
        contentHash: documents.contentHash,
        status: documents.status,
      })
      .from(documents)
      .where(
        and(
          eq(documents.repositoryId, repository.id),
          eq(documents.branch, snapshot.branch),
        ),
      );

    const existingAssets = await db
      .select({
        id: documentAssets.id,
        sourcePath: documentAssets.sourcePath,
        blobSha: documentAssets.blobSha,
        sizeBytes: documentAssets.sizeBytes,
        status: documentAssets.status,
      })
      .from(documentAssets)
      .where(
        and(
          eq(documentAssets.repositoryId, repository.id),
          eq(documentAssets.branch, snapshot.branch),
        ),
      );

    const existingDocumentsMap = new Map(
      existingDocuments.map((document) => [document.sourcePath, document]),
    );
    const existingAssetsMap = new Map(
      existingAssets.map((asset) => [asset.sourcePath, asset]),
    );

    const documentPaths = new Set(
      snapshot.markdownDocuments.map((document) => document.sourcePath),
    );
    const assetPaths = new Set(snapshot.assets.map((asset) => asset.sourcePath));

    const deletedDocumentPaths = existingDocuments
      .filter(
        (document) =>
          !documentPaths.has(document.sourcePath) && document.status !== "deleted",
      )
      .map((document) => document.sourcePath);

    const deletedAssetPaths = existingAssets
      .filter((asset) => !assetPaths.has(asset.sourcePath) && asset.status !== "deleted")
      .map((asset) => asset.sourcePath);

    const changedDocsCount = snapshot.markdownDocuments.reduce((count, document) => {
      const existing = existingDocumentsMap.get(document.sourcePath);
      if (
        !existing ||
        existing.blobSha !== document.blobSha ||
        existing.contentHash !== document.contentHash ||
        existing.status !== "active"
      ) {
        return count + 1;
      }

      return count;
    }, 0);

    const changedAssetsCount = snapshot.assets.reduce((count, asset) => {
      const existing = existingAssetsMap.get(asset.sourcePath);
      if (
        !existing ||
        existing.blobSha !== asset.blobSha ||
        existing.sizeBytes !== asset.sizeBytes ||
        existing.status !== "active"
      ) {
        return count + 1;
      }

      return count;
    }, 0);

    const now = new Date();

    await db.transaction(async (tx) => {
      for (const document of snapshot.markdownDocuments) {
        await tx
          .insert(documents)
          .values({
            repositoryId: repository.id,
            branch: snapshot.branch,
            sourcePath: document.sourcePath,
            slug: document.slug,
            title: document.title,
            summary: document.summary,
            frontmatterJson: document.frontmatterJson,
            bodyMd: document.bodyMd,
            bodyHtml: document.bodyHtml,
            tocJson: document.tocJson,
            searchText: document.searchText,
            blobSha: document.blobSha,
            contentHash: document.contentHash,
            status: "active",
            lastSyncRunId: syncRun.id,
            updatedFromCommit: snapshot.latestCommitSha,
            updatedAt: now,
            deletedAt: null,
          })
          .onConflictDoUpdate({
            target: [documents.repositoryId, documents.branch, documents.sourcePath],
            set: {
              slug: document.slug,
              title: document.title,
              summary: document.summary,
              frontmatterJson: document.frontmatterJson,
              bodyMd: document.bodyMd,
              bodyHtml: document.bodyHtml,
              tocJson: document.tocJson,
              searchText: document.searchText,
              blobSha: document.blobSha,
              contentHash: document.contentHash,
              status: "active",
              lastSyncRunId: syncRun.id,
              updatedFromCommit: snapshot.latestCommitSha,
              updatedAt: now,
              deletedAt: null,
            },
          });
      }

      for (const asset of snapshot.assets) {
        await tx
          .insert(documentAssets)
          .values({
            repositoryId: repository.id,
            branch: snapshot.branch,
            sourcePath: asset.sourcePath,
            assetType: asset.assetType,
            mimeType: asset.mimeType,
            blobSha: asset.blobSha,
            sizeBytes: asset.sizeBytes,
            status: "active",
            lastSyncRunId: syncRun.id,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [
              documentAssets.repositoryId,
              documentAssets.branch,
              documentAssets.sourcePath,
            ],
            set: {
              assetType: asset.assetType,
              mimeType: asset.mimeType,
              blobSha: asset.blobSha,
              sizeBytes: asset.sizeBytes,
              status: "active",
              lastSyncRunId: syncRun.id,
              updatedAt: now,
            },
          });
      }

      if (deletedDocumentPaths.length > 0) {
        await tx
          .update(documents)
          .set({
            status: "deleted",
            lastSyncRunId: syncRun.id,
            updatedAt: now,
            deletedAt: now,
          })
          .where(
            and(
              eq(documents.repositoryId, repository.id),
              eq(documents.branch, snapshot.branch),
              inArray(documents.sourcePath, deletedDocumentPaths),
            ),
          );
      }

      if (deletedAssetPaths.length > 0) {
        await tx
          .update(documentAssets)
          .set({
            status: "deleted",
            lastSyncRunId: syncRun.id,
            updatedAt: now,
          })
          .where(
            and(
              eq(documentAssets.repositoryId, repository.id),
              eq(documentAssets.branch, snapshot.branch),
              inArray(documentAssets.sourcePath, deletedAssetPaths),
            ),
          );
      }

      await tx
        .update(repositories)
        .set({
          lastSyncedCommit: snapshot.latestCommitSha,
          lastSyncedAt: now,
          updatedAt: now,
        })
        .where(eq(repositories.id, repository.id));

      await tx
        .update(syncRuns)
        .set({
          status: "success",
          changedDocsCount,
          changedAssetsCount,
          deletedDocsCount: deletedDocumentPaths.length,
          finishedAt: now,
        })
        .where(eq(syncRuns.id, syncRun.id));
    });

    return {
      status: "success" as const,
      repository: repository.fullName,
      branch: snapshot.branch,
      latestCommitSha: snapshot.latestCommitSha,
      changedDocsCount,
      changedAssetsCount,
      deletedDocsCount: deletedDocumentPaths.length,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown repository sync error";

    await db
      .update(syncRuns)
      .set({
        status: "failed",
        errorMessage,
        finishedAt: new Date(),
      })
      .where(eq(syncRuns.id, syncRun.id));

    throw error;
  }
}
