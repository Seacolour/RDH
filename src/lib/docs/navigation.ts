import {
  getDocumentFileLabel,
  getDocumentNavigationSegments,
  humanizePathSegment,
} from "./display";
import type { DocsDocumentSummary } from "./queries";

export type DocsNavigationNode = {
  key: string;
  titleLabel: string;
  fileLabel: string;
  slug?: string;
  children: DocsNavigationNode[];
};

function sortNavigationNodes(nodes: DocsNavigationNode[]): DocsNavigationNode[] {
  return nodes
    .map((node) => ({
      ...node,
      children: sortNavigationNodes(node.children),
    }))
    .sort((left, right) => {
      const leftIsFolder = left.children.length > 0;
      const rightIsFolder = right.children.length > 0;

      if (leftIsFolder !== rightIsFolder) {
        return leftIsFolder ? -1 : 1;
      }

      return left.fileLabel.localeCompare(right.fileLabel, "zh-CN", {
        numeric: true,
        sensitivity: "base",
      });
    });
}

export function buildDocsNavigation(
  documents: DocsDocumentSummary[],
  docsPath: string,
) {
  const root: DocsNavigationNode[] = [];

  for (const document of documents) {
    const segments = getDocumentNavigationSegments(document.sourcePath, docsPath);
    const fileLabel = getDocumentFileLabel(document.sourcePath, docsPath);

    if (segments.length === 0) {
      root.unshift({
        key: "__root__",
        titleLabel: document.title,
        fileLabel,
        slug: document.slug,
        children: [],
      });
      continue;
    }

    let cursor = root;
    let currentPath = "";

    segments.forEach((segment, index) => {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      const isLeaf = index === segments.length - 1;

      let node = cursor.find((item) => item.key === currentPath);
      if (!node) {
        node = {
          key: currentPath,
          titleLabel: isLeaf ? document.title : humanizePathSegment(segment),
          fileLabel: isLeaf ? fileLabel : segment,
          slug: isLeaf ? document.slug : undefined,
          children: [],
        };
        cursor.push(node);
      } else if (isLeaf) {
        node.titleLabel = document.title;
        node.fileLabel = fileLabel;
        node.slug = document.slug;
      }

      cursor = node.children;
    });
  }

  return sortNavigationNodes(root);
}
