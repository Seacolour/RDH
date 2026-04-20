"use client";

import Link from "next/link";
import { useState } from "react";

import type { DocsDisplayMode } from "@/lib/docs/display";
import type { DocsNavigationNode } from "@/lib/docs/navigation";
import { buildRepositoryDocumentHref } from "@/lib/docs/paths";

type DocsNavigationTreeProps = {
  nodes: DocsNavigationNode[];
  repoKey: string;
  displayMode: DocsDisplayMode;
  activeSlug?: string;
};

function getNodeLabel(node: DocsNavigationNode, displayMode: DocsDisplayMode) {
  return displayMode === "file" ? node.fileLabel : node.titleLabel;
}

function hasActiveDescendant(node: DocsNavigationNode, activeSlug?: string): boolean {
  if (!activeSlug) {
    return false;
  }

  if (node.slug === activeSlug) {
    return true;
  }

  return node.children.some((child) => hasActiveDescendant(child, activeSlug));
}

function ChevronIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`h-3.5 w-3.5 shrink-0 transition ${expanded ? "rotate-90" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}

function FolderIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {expanded ? (
        <>
          <path d="M2.75 6.75h5.1l1.55 1.7h7.85v6.3a1.5 1.5 0 0 1-1.5 1.5H4.25a1.5 1.5 0 0 1-1.5-1.5z" />
          <path d="M2.75 6.75v-.5a1.5 1.5 0 0 1 1.5-1.5h3.2l1.55 1.7" />
        </>
      ) : (
        <>
          <path d="M2.75 6.25a1.5 1.5 0 0 1 1.5-1.5h3.2l1.55 1.75h6.75a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H4.25a1.5 1.5 0 0 1-1.5-1.5z" />
        </>
      )}
    </svg>
  );
}

function FileIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 2.75h5.5l3.5 3.5v9a1.75 1.75 0 0 1-1.75 1.75h-7.5A1.75 1.75 0 0 1 4 15.25v-10.75A1.75 1.75 0 0 1 5.75 2.75z" />
      <path d="M11.5 2.75v3.5H15" />
      <path d="M7 10h6" />
      <path d="M7 13h4" />
    </svg>
  );
}

function FolderNode({
  node,
  repoKey,
  displayMode,
  activeSlug,
  depth,
}: {
  node: DocsNavigationNode;
  repoKey: string;
  displayMode: DocsDisplayMode;
  activeSlug?: string;
  depth: number;
}) {
  const label = getNodeLabel(node, displayMode);
  const selected = node.slug === activeSlug;
  const shouldStartExpanded = activeSlug
    ? hasActiveDescendant(node, activeSlug)
    : depth === 0;
  const [expanded, setExpanded] = useState(shouldStartExpanded);

  const toneClassName = selected
    ? "border-slate-900 bg-slate-900 text-white shadow-sm"
    : expanded
      ? "border-slate-300 bg-slate-50 text-slate-900"
      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50";

  const linkClassName = selected
    ? "text-white"
    : "text-slate-800 hover:text-slate-950";

  return (
    <div className="space-y-2">
      <div className={`rounded-xl border transition ${toneClassName}`}>
        <div className="flex items-center gap-1 p-1">
          <button
            type="button"
            onClick={() => {
              setExpanded((current) => !current);
            }}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition ${
              selected
                ? "hover:bg-white/10"
                : "text-slate-500 hover:bg-white hover:text-slate-900"
            }`}
            aria-expanded={expanded}
            aria-label={`${expanded ? "折叠" : "展开"} ${label}`}
          >
            <ChevronIcon expanded={expanded} />
          </button>

          {node.slug ? (
            <Link
              href={buildRepositoryDocumentHref(repoKey, node.slug, {
                displayMode,
              })}
              className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium transition ${linkClassName}`}
            >
              <FolderIcon expanded={expanded} />
              <span className="truncate">{label}</span>
            </Link>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium">
              <FolderIcon expanded={expanded} />
              <span className="truncate">{label}</span>
            </div>
          )}

          <span
            className={`mr-2 inline-flex min-w-7 items-center justify-center rounded-md px-2 py-1 text-[11px] font-semibold ${
              selected
                ? "bg-white/10 text-white/85"
                : "bg-white text-slate-500 ring-1 ring-inset ring-slate-200"
            }`}
          >
            {node.children.length}
          </span>
        </div>
      </div>

      {expanded ? (
        <div className="ml-4 space-y-2 border-l border-slate-200 pl-3">
          {node.children.map((child) => (
            <NavigationNode
              key={child.key}
              node={child}
              repoKey={repoKey}
              displayMode={displayMode}
              activeSlug={activeSlug}
              depth={depth + 1}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function NavigationNode({
  node,
  repoKey,
  displayMode,
  activeSlug,
  depth,
}: {
  node: DocsNavigationNode;
  repoKey: string;
  displayMode: DocsDisplayMode;
  activeSlug?: string;
  depth: number;
}) {
  if (node.children.length > 0) {
    return (
      <FolderNode
        node={node}
        repoKey={repoKey}
        displayMode={displayMode}
        activeSlug={activeSlug}
        depth={depth}
      />
    );
  }

  const label = getNodeLabel(node, displayMode);
  const selected = node.slug === activeSlug;

  if (!node.slug) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-500">
        <FileIcon />
        <span className="truncate">{label}</span>
      </div>
    );
  }

  return (
    <Link
      href={buildRepositoryDocumentHref(repoKey, node.slug, {
        displayMode,
      })}
      className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${
        selected
          ? "border-slate-900 bg-slate-900 text-white shadow-sm"
          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950"
      }`}
    >
      <FileIcon />
      <span className="truncate font-medium">{label}</span>
    </Link>
  );
}

export function DocsNavigationTree({
  nodes,
  repoKey,
  displayMode,
  activeSlug,
}: DocsNavigationTreeProps) {
  return (
    <div className="space-y-2">
      {nodes.map((node) => (
        <NavigationNode
          key={node.key}
          node={node}
          repoKey={repoKey}
          displayMode={displayMode}
          activeSlug={activeSlug}
          depth={0}
        />
      ))}
    </div>
  );
}
