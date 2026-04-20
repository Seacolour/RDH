import { eq } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { repositories } from "@/lib/db/schema";
import { hasDatabaseConfig } from "@/lib/env";
import { enqueueRepositorySyncJob } from "@/lib/queue/repository-sync";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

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

export async function POST(_request: Request, context: RouteContext) {
  if (!hasDatabaseConfig()) {
    return createDatabaseNotReadyResponse();
  }

  const { id } = await context.params;
  const repositoryId = Number(id);

  if (!Number.isInteger(repositoryId) || repositoryId <= 0) {
    return Response.json(
      {
        ok: false,
        error: "Invalid repository id.",
      },
      { status: 400 },
    );
  }

  const db = getDb();
  const [repository] = await db
    .select({
      id: repositories.id,
      installationId: repositories.installationId,
      githubRepoId: repositories.githubRepoId,
      owner: repositories.owner,
      name: repositories.name,
      fullName: repositories.fullName,
      trackedBranch: repositories.trackedBranch,
      enabled: repositories.enabled,
    })
    .from(repositories)
    .where(eq(repositories.id, repositoryId))
    .limit(1);

  if (!repository) {
    return Response.json(
      {
        ok: false,
        error: "Repository not found.",
      },
      { status: 404 },
    );
  }

  if (!repository.enabled) {
    return Response.json(
      {
        ok: false,
        error: "Repository is disabled.",
      },
      { status: 409 },
    );
  }

  const requestId = `manual-sync:${repository.id}:${Date.now()}`;
  const job = await enqueueRepositorySyncJob({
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

  return Response.json(
    {
      ok: true,
      queued: true,
      jobId: job.id,
      requestId,
      repository: {
        id: repository.id,
        fullName: repository.fullName,
        trackedBranch: repository.trackedBranch,
      },
    },
    { status: 202 },
  );
}
