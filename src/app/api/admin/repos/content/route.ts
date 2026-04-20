import { randomUUID } from "node:crypto";
import { z } from "zod";
import { eq } from "drizzle-orm";

import {
  getRepositoryMarkdownFile,
  resolveEditableMarkdownPath,
  updateRepositoryMarkdownFile,
} from "@/lib/admin/repository-content";
import { getDb } from "@/lib/db/client";
import { repositories } from "@/lib/db/schema";
import { hasDatabaseConfig } from "@/lib/env";
import { enqueueRepositorySyncJob } from "@/lib/queue/repository-sync";

export const runtime = "nodejs";

const updatePayloadSchema = z.object({
  repoKey: z.string().min(1),
  sourcePath: z.string().min(1),
  content: z.string(),
  sha: z.string().min(1),
  message: z.string().trim().min(1).max(200).optional(),
});

function createDatabaseNotReadyResponse() {
  return Response.json(
    {
      ok: false,
      error:
        "DATABASE_URL is not configured yet. Add your local PostgreSQL connection first.",
    },
    { status: 503 },
  );
}

async function getRepositoryByKey(repoKey: string) {
  const db = getDb();
  const [repository] = await db
    .select({
      id: repositories.id,
      githubRepoId: repositories.githubRepoId,
      installationId: repositories.installationId,
      owner: repositories.owner,
      name: repositories.name,
      fullName: repositories.fullName,
      repoKey: repositories.repoKey,
      trackedBranch: repositories.trackedBranch,
      docsPath: repositories.docsPath,
      enabled: repositories.enabled,
    })
    .from(repositories)
    .where(eq(repositories.repoKey, repoKey))
    .limit(1);

  return repository ?? null;
}

export async function GET(request: Request) {
  if (!hasDatabaseConfig()) {
    return createDatabaseNotReadyResponse();
  }

  const url = new URL(request.url);
  const repoKey = (url.searchParams.get("repoKey") ?? "").trim();
  const sourcePath = (url.searchParams.get("sourcePath") ?? "").trim();

  if (!repoKey || !sourcePath) {
    return Response.json(
      { ok: false, error: "Missing repoKey or sourcePath." },
      { status: 400 },
    );
  }

  const repository = await getRepositoryByKey(repoKey);
  if (!repository || !repository.enabled) {
    return Response.json({ ok: false, error: "Repository not found." }, { status: 404 });
  }

  const normalizedSourcePath = resolveEditableMarkdownPath(
    sourcePath,
    repository.docsPath,
  );
  if (!normalizedSourcePath) {
    return Response.json(
      { ok: false, error: "Only markdown files inside docsPath are editable." },
      { status: 400 },
    );
  }

  try {
    const file = await getRepositoryMarkdownFile(repository, normalizedSourcePath);
    return Response.json({ ok: true, file });
  } catch {
    return Response.json({ ok: false, error: "File not found in repository." }, { status: 404 });
  }
}

export async function POST(request: Request) {
  if (!hasDatabaseConfig()) {
    return createDatabaseNotReadyResponse();
  }

  const parsed = updatePayloadSchema.safeParse((await request.json()) as unknown);
  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: "Invalid payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const repository = await getRepositoryByKey(parsed.data.repoKey);
  if (!repository || !repository.enabled) {
    return Response.json({ ok: false, error: "Repository not found." }, { status: 404 });
  }

  const normalizedSourcePath = resolveEditableMarkdownPath(
    parsed.data.sourcePath,
    repository.docsPath,
  );
  if (!normalizedSourcePath) {
    return Response.json(
      { ok: false, error: "Only markdown files inside docsPath are editable." },
      { status: 400 },
    );
  }

  const commitMessage =
    parsed.data.message ??
    `docs: update ${normalizedSourcePath} via MRDH editor`;

  try {
    const updateResult = await updateRepositoryMarkdownFile(repository, {
      sourcePath: normalizedSourcePath,
      content: parsed.data.content,
      sha: parsed.data.sha,
      message: commitMessage,
    });

    const requestId = `manual-edit:${repository.id}:${Date.now()}:${randomUUID()}`;
    await enqueueRepositorySyncJob({
      repositoryId: repository.id,
      installationId: repository.installationId,
      githubRepoId: repository.githubRepoId,
      owner: repository.owner,
      name: repository.name,
      fullName: repository.fullName,
      ref: `refs/heads/${repository.trackedBranch}`,
      trigger: "manual",
      requestId,
    });

    return Response.json({
      ok: true,
      commitSha: updateResult.commitSha,
      queued: true,
      requestId,
      sourcePath: normalizedSourcePath,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update markdown file.";
    const status = /sha/i.test(message) || /409/.test(message) ? 409 : 400;

    return Response.json(
      { ok: false, error: message },
      { status },
    );
  }
}
