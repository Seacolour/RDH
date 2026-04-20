import { extname, posix } from "node:path";

import type { DocsDisplayMode } from "./display";

const ABSOLUTE_URL_PATTERN = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

function encodePathSegments(value: string) {
  return value
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function isExternalHref(value: string) {
  return ABSOLUTE_URL_PATTERN.test(value);
}

type BuildRepositoryDocumentHrefOptions = {
  displayMode?: DocsDisplayMode;
};

export function buildRepositoryDocumentHref(
  repoKey: string,
  slug: string,
  options?: BuildRepositoryDocumentHrefOptions,
) {
  const normalizedSlug = slug === "/" ? "" : `/${encodePathSegments(slug)}`;
  const search = options?.displayMode === "file" ? "?display=file" : "";

  return `/p/${encodeURIComponent(repoKey)}${normalizedSlug}${search}`;
}

export function buildAssetProxyUrl(repoKey: string, sourcePath: string) {
  return `/api/assets/${encodeURIComponent(repoKey)}/${encodePathSegments(
    sourcePath,
  )}`;
}

export function resolveRepoRelativePath(baseSourcePath: string, value: string) {
  const cleanValue = value.trim();

  if (!cleanValue || isExternalHref(cleanValue) || cleanValue.startsWith("#")) {
    return null;
  }

  const normalizedValue = cleanValue.startsWith("/")
    ? cleanValue.slice(1)
    : posix.normalize(posix.join(posix.dirname(baseSourcePath), cleanValue));

  return normalizedValue.replace(/^\/+/, "");
}

export function isMarkdownFilePath(value: string) {
  return [".md", ".mdx"].includes(extname(value).toLowerCase());
}
