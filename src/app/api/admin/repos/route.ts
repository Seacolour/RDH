import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import {
  FIXED_GITHUB_INSTALLATION_ID,
  FIXED_GITHUB_OWNER,
} from "@/lib/admin/repository-defaults";
import { getDb } from "@/lib/db/client";
import { githubInstallations, repositories } from "@/lib/db/schema";
import { hasDatabaseConfig } from "@/lib/env";
import {
  getInstallationDetails,
  getInstallationOctokit,
  getRepositoryDetailsForInstallation,
  hasContentsReadPermission,
} from "@/lib/github/app";
import { buildRepoKey } from "@/lib/repositories/repo-key";

export const runtime = "nodejs";

const createRepositorySchema = z.object({
  installationId: z.number().int().positive().optional(),
  githubRepoId: z.number().int().positive().optional(),
  owner: z.string().min(1).optional(),
  name: z.string().min(1),
  defaultBranch: z.string().min(1).optional(),
  trackedBranch: z.string().min(1).optional(),
  docsPath: z.string().min(1).default("docs"),
  repoKey: z.string().min(1).optional(),
  enabled: z.boolean().optional(),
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

export async function GET() {
  if (!hasDatabaseConfig()) {
    return createDatabaseNotReadyResponse();
  }

  const db = getDb();
  const items = await db
    .select({
      id: repositories.id,
      githubRepoId: repositories.githubRepoId,
      owner: repositories.owner,
      name: repositories.name,
      fullName: repositories.fullName,
      repoKey: repositories.repoKey,
      defaultBranch: repositories.defaultBranch,
      trackedBranch: repositories.trackedBranch,
      docsPath: repositories.docsPath,
      enabled: repositories.enabled,
      lastSyncedCommit: repositories.lastSyncedCommit,
      lastSyncedAt: repositories.lastSyncedAt,
      updatedAt: repositories.updatedAt,
    })
    .from(repositories)
    .orderBy(desc(repositories.updatedAt));

  return Response.json({ ok: true, items });
}

export async function POST(request: Request) {
  if (!hasDatabaseConfig()) {
    return createDatabaseNotReadyResponse();
  }

  const json = (await request.json()) as unknown;
  const parsed = createRepositorySchema.safeParse(json);

  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: "Invalid repository payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const db = getDb();
  const installationId = FIXED_GITHUB_INSTALLATION_ID;
  const owner = FIXED_GITHUB_OWNER;

  if (
    parsed.data.installationId !== undefined &&
    parsed.data.installationId !== installationId
  ) {
    return Response.json(
      {
        ok: false,
        error: `当前系统固定使用 Installation ID ${installationId}，不支持切换到 ${parsed.data.installationId}。`,
      },
      { status: 400 },
    );
  }

  if (parsed.data.owner !== undefined && parsed.data.owner !== owner) {
    return Response.json(
      {
        ok: false,
        error: `当前系统固定使用 Owner ${owner}，不支持切换到 ${parsed.data.owner}。`,
      },
      { status: 400 },
    );
  }

  const fullName = `${owner}/${parsed.data.name}`;
  const installation = await getInstallationDetails(installationId);

  if (!hasContentsReadPermission(installation.permissions)) {
    return Response.json(
      {
        ok: false,
        error: `GitHub App installation ${installation.githubInstallationId} 当前没有 contents:read 权限。请到 GitHub App 设置里为 Repository contents 授予只读或读写权限，并重新批准安装后再保存仓库。当前权限：${JSON.stringify(
          installation.permissions,
        )}`,
      },
      { status: 409 },
    );
  }

  const repositoryDetails = await getRepositoryDetailsForInstallation(
    installationId,
    owner,
    parsed.data.name,
  );

  if (
    parsed.data.githubRepoId !== undefined &&
    repositoryDetails.id !== parsed.data.githubRepoId
  ) {
    return Response.json(
      {
        ok: false,
        error: `GitHub Repo ID 不匹配。你填写的是 ${parsed.data.githubRepoId}，但 ${fullName} 的真实 repo id 是 ${repositoryDetails.id}。`,
      },
      { status: 400 },
    );
  }

  const actualDefaultBranch = repositoryDetails.default_branch;
  const targetBranch =
    parsed.data.trackedBranch ?? parsed.data.defaultBranch ?? actualDefaultBranch;
  const now = new Date();
  const [existingRepository] = await db
    .select({
      id: repositories.id,
      repoKey: repositories.repoKey,
    })
    .from(repositories)
    .where(
      and(
        eq(repositories.githubRepoId, repositoryDetails.id),
        eq(repositories.trackedBranch, targetBranch),
      ),
    )
    .limit(1);
  const repoKey =
    parsed.data.repoKey ??
    existingRepository?.repoKey ??
    buildRepoKey(fullName, {
      trackedBranch: targetBranch,
      defaultBranch: actualDefaultBranch,
    });

  const [repoKeyConflict] = await db
    .select({
      id: repositories.id,
      fullName: repositories.fullName,
      trackedBranch: repositories.trackedBranch,
    })
    .from(repositories)
    .where(eq(repositories.repoKey, repoKey))
    .limit(1);

  if (repoKeyConflict && repoKeyConflict.id !== existingRepository?.id) {
    return Response.json(
      {
        ok: false,
        error: `repoKey ${repoKey} 已被 ${repoKeyConflict.fullName}@${repoKeyConflict.trackedBranch} 占用，请换一个 repoKey。`,
      },
      { status: 409 },
    );
  }

  try {
    const octokit = await getInstallationOctokit(installationId);
    await octokit.request("GET /repos/{owner}/{repo}/contents/{path}", {
      owner,
      repo: parsed.data.name,
      path: parsed.data.docsPath,
      ref: targetBranch,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to verify docs path";

    return Response.json(
      {
        ok: false,
        error: `无法在 ${fullName}@${targetBranch} 下访问 ${parsed.data.docsPath}。请确认 docsPath、trackedBranch 和 GitHub App 权限是否正确。原始错误：${message}`,
      },
      { status: 400 },
    );
  }

  await db
    .insert(githubInstallations)
    .values({
      githubInstallationId: installation.githubInstallationId,
      accountLogin: installation.accountLogin,
      accountType: installation.accountType,
      permissionsJson: installation.permissions,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: githubInstallations.githubInstallationId,
      set: {
        accountLogin: installation.accountLogin,
        accountType: installation.accountType,
        permissionsJson: installation.permissions,
        updatedAt: now,
      },
    });

  const [repository] = await db
    .insert(repositories)
    .values({
      installationId,
      githubRepoId: repositoryDetails.id,
      owner,
      name: parsed.data.name,
      fullName,
      repoKey,
      defaultBranch: actualDefaultBranch,
      trackedBranch: targetBranch,
      docsPath: parsed.data.docsPath,
      enabled: parsed.data.enabled ?? true,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [repositories.githubRepoId, repositories.trackedBranch],
      set: {
        installationId,
        githubRepoId: repositoryDetails.id,
        owner,
        name: parsed.data.name,
        fullName,
        repoKey,
        defaultBranch: actualDefaultBranch,
        docsPath: parsed.data.docsPath,
        enabled: parsed.data.enabled ?? true,
        updatedAt: now,
      },
    })
    .returning();

  return Response.json({ ok: true, item: repository }, { status: 201 });
}
