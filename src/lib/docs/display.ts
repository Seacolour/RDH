export type DocsDisplayMode = "title" | "file";

function stripMarkdownExtension(value: string) {
  return value.replace(/\.(md|mdx)$/i, "");
}

function stripDocsPrefix(sourcePath: string, docsPath: string) {
  return sourcePath.slice(docsPath.length).replace(/^\/+/, "");
}

export function resolveDocsDisplayMode(
  value: string | string[] | undefined,
): DocsDisplayMode {
  const candidate = Array.isArray(value) ? value[0] : value;

  return candidate === "file" ? "file" : "title";
}

export function humanizePathSegment(value: string) {
  return value
    .replace(/\.(md|mdx)$/i, "")
    .split(/[-_]/g)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

export function getDocumentRelativePath(sourcePath: string, docsPath: string) {
  return stripDocsPrefix(sourcePath, docsPath);
}

export function getDocumentNavigationSegments(
  sourcePath: string,
  docsPath: string,
) {
  const relativePath = getDocumentRelativePath(sourcePath, docsPath);
  const withoutExtension = stripMarkdownExtension(relativePath);
  const segments = withoutExtension.split("/").filter(Boolean);

  if (segments.at(-1)?.toLowerCase() === "index") {
    segments.pop();
  }

  return segments;
}

export function getDocumentFileLabel(sourcePath: string, docsPath: string) {
  const relativePath = getDocumentRelativePath(sourcePath, docsPath);
  const segments = relativePath.split("/").filter(Boolean);
  const fileName = stripMarkdownExtension(segments.at(-1) ?? "README");

  if (fileName.toLowerCase() === "index" && segments.length > 1) {
    return segments.at(-2) ?? fileName;
  }

  return fileName;
}

export function getDocumentDisplayLabel(
  document: { title: string; sourcePath: string },
  docsPath: string,
  displayMode: DocsDisplayMode,
) {
  if (displayMode === "file") {
    return getDocumentFileLabel(document.sourcePath, docsPath);
  }

  return document.title;
}
