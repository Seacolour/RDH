import type { App } from "@octokit/app";

import {
  getServerEnv,
  requireServerEnv,
  resolveGitHubPrivateKey,
} from "../env";

let cachedApp: App | null = null;

export type GitHubInstallationPermissions = Record<string, string>;

export type GitHubInstallationDetails = {
  githubInstallationId: number;
  accountLogin: string;
  accountType: string;
  repositorySelection: string;
  permissions: GitHubInstallationPermissions;
};

export async function getGitHubApp() {
  if (cachedApp) {
    return cachedApp;
  }

  const env = requireServerEnv(["GITHUB_APP_ID", "GITHUB_WEBHOOK_SECRET"]);
  const privateKey = resolveGitHubPrivateKey(env);

  if (!privateKey) {
    throw new Error(
      "Missing GitHub App private key. Set GITHUB_APP_PRIVATE_KEY or GITHUB_APP_PRIVATE_KEY_PATH.",
    );
  }

  const { App } = await import("@octokit/app");

  cachedApp = new App({
    appId: env.GITHUB_APP_ID,
    privateKey,
    webhooks: {
      secret: env.GITHUB_WEBHOOK_SECRET,
    },
  });

  return cachedApp;
}

export async function getInstallationOctokit(installationId: number) {
  const app = await getGitHubApp();
  return app.getInstallationOctokit(installationId);
}

export async function getInstallationDetails(
  installationId: number,
): Promise<GitHubInstallationDetails> {
  const app = await getGitHubApp();
  const response = await app.octokit.request(
    "GET /app/installations/{installation_id}",
    {
      installation_id: installationId,
    },
  );
  const account = response.data.account;
  const accountLogin =
    account && "login" in account
      ? account.login
      : account && "slug" in account
        ? account.slug
        : "";
  const accountType = account && "type" in account ? account.type : "Unknown";

  return {
    githubInstallationId: response.data.id,
    accountLogin,
    accountType,
    repositorySelection: response.data.repository_selection,
    permissions: response.data.permissions as GitHubInstallationPermissions,
  };
}

export function hasContentsReadPermission(
  permissions: GitHubInstallationPermissions,
) {
  return permissions.contents === "read" || permissions.contents === "write";
}

export type InstallationRepositoryDetails = {
  id: number;
  name: string;
  owner: string;
  full_name: string;
  default_branch: string;
  private: boolean;
};

export async function getRepositoryDetailsForInstallation(
  installationId: number,
  owner: string,
  repo: string,
): Promise<InstallationRepositoryDetails> {
  const octokit = await getInstallationOctokit(installationId);
  const response = await octokit.request("GET /repos/{owner}/{repo}", {
    owner,
    repo,
  });

  return {
    id: response.data.id,
    name: response.data.name,
    owner: response.data.owner.login,
    full_name: response.data.full_name,
    default_branch: response.data.default_branch,
    private: response.data.private,
  };
}

export async function listInstallationRepositories(
  installationId: number,
  owner?: string,
): Promise<InstallationRepositoryDetails[]> {
  const octokit = await getInstallationOctokit(installationId);
  const items: InstallationRepositoryDetails[] = [];
  let page = 1;

  while (true) {
    const response = await octokit.request("GET /installation/repositories", {
      per_page: 100,
      page,
    });

    const repositories = response.data.repositories
      .map((repository) => ({
        id: repository.id,
        name: repository.name,
        owner: repository.owner.login,
        full_name: repository.full_name,
        default_branch: repository.default_branch,
        private: repository.private,
      }))
      .filter((repository) => (owner ? repository.owner === owner : true));

    items.push(...repositories);

    if (response.data.repositories.length < 100) {
      break;
    }

    page += 1;
  }

  return items.sort((left, right) => left.full_name.localeCompare(right.full_name));
}

export type InstallationRepositoryBranch = {
  name: string;
  protected: boolean;
};

export async function listRepositoryBranchesForInstallation(
  installationId: number,
  owner: string,
  repo: string,
): Promise<InstallationRepositoryBranch[]> {
  const octokit = await getInstallationOctokit(installationId);
  const items: InstallationRepositoryBranch[] = [];
  let page = 1;

  while (true) {
    const response = await octokit.request("GET /repos/{owner}/{repo}/branches", {
      owner,
      repo,
      per_page: 100,
      page,
    });

    items.push(
      ...response.data.map((branch) => ({
        name: branch.name,
        protected: branch.protected,
      })),
    );

    if (response.data.length < 100) {
      break;
    }

    page += 1;
  }

  return items;
}

export function getDefaultGitHubOwner() {
  return getServerEnv().GITHUB_DEFAULT_OWNER;
}
