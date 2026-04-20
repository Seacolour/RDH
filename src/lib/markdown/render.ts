import matter from "gray-matter";
import { remark } from "remark";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import { visit } from "unist-util-visit";

export type MarkdownHeading = {
  depth: number;
  text: string;
  slug: string;
};

function slugifyHeading(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\u4e00-\u9fa5\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function collectText(node: unknown): string {
  if (!node || typeof node !== "object") {
    return "";
  }

  const current = node as { value?: string; children?: unknown[] };
  const directValue = typeof current.value === "string" ? current.value : "";
  const childText = Array.isArray(current.children)
    ? current.children.map(collectText).join("")
    : "";

  return `${directValue}${childText}`;
}

function captureHeadings() {
  return (tree: unknown, file: { data: Record<string, unknown> }) => {
    const headings: MarkdownHeading[] = [];

    visit(tree as Parameters<typeof visit>[0], "heading", (node: unknown) => {
      if (!node || typeof node !== "object") {
        return;
      }

      const heading = node as { depth?: number; children?: unknown[] };
      const text = Array.isArray(heading.children)
        ? heading.children.map(collectText).join("").trim()
        : "";

      if (!text) {
        return;
      }

      headings.push({
        depth: heading.depth ?? 0,
        text,
        slug: slugifyHeading(text),
      });
    });

    file.data.headings = headings;
  };
}

export async function renderMarkdownDocument(source: string) {
  const parsed = matter(source);
  const processor = remark()
    .use(remarkGfm)
    .use(captureHeadings)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(rehypeAutolinkHeadings, { behavior: "append" })
    .use(rehypeStringify);

  const file = await processor.process(parsed.content);

  return {
    frontmatter: parsed.data as Record<string, unknown>,
    markdown: parsed.content,
    html: String(file),
    headings: ((file.data.headings as MarkdownHeading[] | undefined) ?? []).map(
      (heading) => ({
        ...heading,
        slug: heading.slug || slugifyHeading(heading.text),
      }),
    ),
  };
}
