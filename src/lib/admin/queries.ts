import "server-only";

import { desc, eq } from "drizzle-orm";

import {
  FIXED_GITHUB_INSTALLATION_ID,
  FIXED_GITHUB_OWNER,
} from "./repository-defaults";
import { getDb } from "../db/client";
import { hasDatabaseConfig, hasGitHubAppConfig } from "../env";
import { repositories, syncRuns } from "../db/schema";
import { listInstallationRepositories } from "../github/app";

export type AdminRepositoryItem = {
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
  lastSyncedAt: Date | null;
  updatedAt: Date;
};

export type AdminSyncRunItem = {
  id: number;
  repositoryId: number;
  repositoryFullName: string;
  repoKey: string;
  triggerType: "bootstrap" | "webhook" | "manual" | "scheduled";
  requestId: string | null;
  beforeSha: string | null;
  afterSha: string | null;
  targetBranch: string;
  status: "queued" | "running" | "success" | "failed" | "partial_success";
  changedDocsCount: number;
  changedAssetsCount: number;
  deletedDocsCount: number;
  errorMessage: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
};

export type AdminAvailableRepositoryItem = {
  id: number;
  name: string;
  owner: string;
  fullName: string;
  defaultBranch: string;
  private: boolean;
};

export async function getAdminRepositories() {
  if (!hasDatabaseConfig()) {
    return {
      configured: false as const,
      items: [] as AdminRepositoryItem[],
    };
  }

  const db = getDb();
  const items = await db
    .select({
      id: repositories.id,
      githubRepoId: repositories.githubRepoId,
      installationId: repositories.installationId,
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

  return {
    configured: true as const,
    items,
  };
}

export async function getRecentSyncRuns(limit = 30) {
  if (!hasDatabaseConfig()) {
    return {
      configured: false as const,
      items: [] as AdminSyncRunItem[],
    };
  }

  const db = getDb();
  const items = await db
    .select({
      id: syncRuns.id,
      repositoryId: syncRuns.repositoryId,
      repositoryFullName: repositories.fullName,
      repoKey: repositories.repoKey,
      triggerType: syncRuns.triggerType,
      requestId: syncRuns.requestId,
      beforeSha: syncRuns.beforeSha,
      afterSha: syncRuns.afterSha,
      targetBranch: syncRuns.targetBranch,
      status: syncRuns.status,
      changedDocsCount: syncRuns.changedDocsCount,
      changedAssetsCount: syncRuns.changedAssetsCount,
      deletedDocsCount: syncRuns.deletedDocsCount,
      errorMessage: syncRuns.errorMessage,
      startedAt: syncRuns.startedAt,
      finishedAt: syncRuns.finishedAt,
      createdAt: syncRuns.createdAt,
    })
    .from(syncRuns)
    .innerJoin(repositories, eq(syncRuns.repositoryId, repositories.id))
    .orderBy(desc(syncRuns.createdAt))
    .limit(limit);

  return {
    configured: true as const,
    items,
  };
}

export async function getAdminAvailableRepositories() {
  if (!hasGitHubAppConfig()) {
    return {
      configured: false as const,
      items: [] as AdminAvailableRepositoryItem[],
      error: "GitHub App 尚未配置完成，当前无法拉取可访问仓库列表。",
    };
  }

  try {
    const items = await listInstallationRepositories(
      FIXED_GITHUB_INSTALLATION_ID,
      FIXED_GITHUB_OWNER,
    );

    return {
      configured: true as const,
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        owner: item.owner,
        fullName: item.full_name,
        defaultBranch: item.default_branch,
        private: item.private,
      })),
      error: null,
    };
  } catch (error) {
    return {
      configured: true as const,
      items: [] as AdminAvailableRepositoryItem[],
      error:
        error instanceof Error
          ? error.message
          : "拉取可访问仓库列表时发生未知错误。",
    };
  }
}
