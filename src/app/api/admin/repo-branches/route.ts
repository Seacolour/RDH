import { z } from "zod";

import {
  FIXED_GITHUB_INSTALLATION_ID,
  FIXED_GITHUB_OWNER,
} from "@/lib/admin/repository-defaults";
import { hasGitHubAppConfig } from "@/lib/env";
import {
  getRepositoryDetailsForInstallation,
  listRepositoryBranchesForInstallation,
} from "@/lib/github/app";

export const runtime = "nodejs";

const searchParamsSchema = z.object({
  repo: z.string().min(1),
});

export async function GET(request: Request) {
  if (!hasGitHubAppConfig()) {
    return Response.json(
      {
        ok: false,
        error: "GitHub App 尚未配置完成，当前无法拉取分支列表。",
      },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const parsed = searchParamsSchema.safeParse({
    repo: url.searchParams.get("repo") ?? "",
  });

  if (!parsed.success) {
    return Response.json(
      {
        ok: false,
        error: "缺少有效的 repo 参数。",
      },
      { status: 400 },
    );
  }

  try {
    const [repository, branches] = await Promise.all([
      getRepositoryDetailsForInstallation(
        FIXED_GITHUB_INSTALLATION_ID,
        FIXED_GITHUB_OWNER,
        parsed.data.repo,
      ),
      listRepositoryBranchesForInstallation(
        FIXED_GITHUB_INSTALLATION_ID,
        FIXED_GITHUB_OWNER,
        parsed.data.repo,
      ),
    ]);

    return Response.json({
      ok: true,
      repository: {
        id: repository.id,
        name: repository.name,
        fullName: repository.full_name,
        defaultBranch: repository.default_branch,
      },
      branches: branches.map((branch) => ({
        name: branch.name,
        protected: branch.protected,
        isDefault: branch.name === repository.default_branch,
      })),
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "拉取仓库分支列表时发生未知错误。",
      },
      { status: 500 },
    );
  }
}
