import { posix } from "node:path";

import { getInstallationOctokit } from "../github/app";

type RepositoryContentTarget = {
  installationId: number;
  owner: string;
  name: string;
  trackedBranch: string;
  docsPath: string;
};

export type RepositoryMarkdownFile = {
  sourcePath: string;
  sha: string;
  content: string;
};

function normalizePath(value: string) {
  return value.replace(/\\/g, "/").trim().replace(/^\/+/, "");
}

function normalizeDocsPath(docsPath: string) {
  return normalizePath(docsPath).replace(/\/+$/, "") || "docs";
}

export function resolveEditableMarkdownPath(sourcePath: string, docsPath: string) {
  const normalizedSourcePath = normalizePath(sourcePath);
  const normalizedDocsPath = normalizeDocsPath(docsPath);
  const normalized = posix.normalize(`/${normalizedSourcePath}`).replace(/^\/+/, "");

  if (!normalized || normalized.startsWith("../")) {
    return null;
  }

  if (
    normalized !== normalizedDocsPath &&
    !normalized.startsWith(`${normalizedDocsPath}/`)
  ) {
    return null;
  }

  if (!/\.(md|mdx)$/i.test(normalized)) {
    return null;
  }

  return normalized;
}

function decodeBlobContent(content: string, encoding: string) {
  if (encoding !== "base64") {
    throw new Error(`Unsupported Git blob encoding: ${encoding}`);
  }

  return Buffer.from(content.replace(/\s/g, ""), "base64").toString("utf8");
}

export async function getRepositoryMarkdownFile(
  repository: RepositoryContentTarget,
  sourcePath: string,
): Promise<RepositoryMarkdownFile> {
  const octokit = await getInstallationOctokit(repository.installationId);
  const response = await octokit.request(
    "GET /repos/{owner}/{repo}/contents/{path}",
    {
      owner: repository.owner,
      repo: repository.name,
      path: sourcePath,
      ref: repository.trackedBranch,
    },
  );

  if (Array.isArray(response.data) || response.data.type !== "file") {
    throw new Error("The target path is not a file.");
  }

  return {
    sourcePath,
    sha: response.data.sha,
    content: decodeBlobContent(response.data.content, response.data.encoding),
  };
}

export async function updateRepositoryMarkdownFile(
  repository: RepositoryContentTarget,
  input: {
    sourcePath: string;
    content: string;
    sha: string;
    message: string;
  },
) {
  const octokit = await getInstallationOctokit(repository.installationId);
  const response = await octokit.request("PUT /repos/{owner}/{repo}/contents/{path}", {
    owner: repository.owner,
    repo: repository.name,
    path: input.sourcePath,
    branch: repository.trackedBranch,
    message: input.message,
    content: Buffer.from(input.content, "utf8").toString("base64"),
    sha: input.sha,
  });

  return {
    commitSha: response.data.commit.sha,
  };
}
