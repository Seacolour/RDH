import {
  buildAssetProxyUrl,
  buildRepositoryDocumentHref,
  isMarkdownFilePath,
  resolveRepoRelativePath,
} from "./paths";
import type { DocsDisplayMode } from "./display";

type RewriteDocumentHtmlOptions = {
  repoKey: string;
  docsPath: string;
  sourcePath: string;
  displayMode: DocsDisplayMode;
  documentSlugBySourcePath: Map<string, string>;
};

function splitSuffix(value: string) {
  const match = value.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/);

  return {
    path: match?.[1] ?? value,
    search: match?.[2] ?? "",
    hash: match?.[3] ?? "",
  };
}

function resolveDocumentTarget(
  targetPath: string,
  documentSlugBySourcePath: Map<string, string>,
) {
  const candidates = [
    targetPath,
    `${targetPath}.md`,
    `${targetPath}.mdx`,
    `${targetPath}/index.md`,
    `${targetPath}/index.mdx`,
  ];

  for (const candidate of candidates) {
    const slug = documentSlugBySourcePath.get(candidate);
    if (slug) {
      return slug;
    }
  }

  return null;
}

export function rewriteDocumentHtml(
  html: string,
  options: RewriteDocumentHtmlOptions,
) {
  return html.replace(
    /\b(href|src)="([^"]+)"/g,
    (fullMatch, attribute: string, rawValue: string) => {
      const { path, search, hash } = splitSuffix(rawValue);
      const resolvedPath = resolveRepoRelativePath(options.sourcePath, path);

      if (!resolvedPath) {
        return fullMatch;
      }

      if (attribute === "href") {
        const linkedSlug = resolveDocumentTarget(
          resolvedPath,
          options.documentSlugBySourcePath,
        );

        if (linkedSlug) {
          return `${attribute}="${buildRepositoryDocumentHref(
            options.repoKey,
            linkedSlug,
            { displayMode: options.displayMode },
          )}${hash}"`;
        }

        if (isMarkdownFilePath(resolvedPath)) {
          return `${attribute}="${buildRepositoryDocumentHref(
            options.repoKey,
            linkedSlug ?? "/",
            { displayMode: options.displayMode },
          )}${hash}"`;
        }
      }

      return `${attribute}="${buildAssetProxyUrl(
        options.repoKey,
        resolvedPath,
      )}${search}${hash}"`;
    },
  );
}
