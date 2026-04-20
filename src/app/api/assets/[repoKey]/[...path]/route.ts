import { extname } from "node:path";

import { getDocsRepositoryByKey } from "@/lib/docs/queries";
import { getInstallationOctokit } from "@/lib/github/app";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    repoKey: string;
    path: string[];
  }>;
};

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

  return mimeTypes[extension] ?? "application/octet-stream";
}

function decodeBlobContent(content: string, encoding: string) {
  if (encoding !== "base64") {
    throw new Error(`Unsupported Git blob encoding: ${encoding}`);
  }

  return Buffer.from(content.replace(/\s/g, ""), "base64");
}

export async function GET(_request: Request, context: RouteContext) {
  const { repoKey, path } = await context.params;
  const repository = await getDocsRepositoryByKey(repoKey);

  if (!repository || !path || path.length === 0) {
    return new Response("Not found", { status: 404 });
  }

  const sourcePath = path.join("/");

  try {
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
      return new Response("Not found", { status: 404 });
    }

    const body = decodeBlobContent(response.data.content, response.data.encoding);

    return new Response(body, {
      status: 200,
      headers: {
        "content-type": detectMimeType(sourcePath),
        "cache-control": "public, max-age=300",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
