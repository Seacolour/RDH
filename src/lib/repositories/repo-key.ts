export function buildRepoKey(fullName: string) {
  const normalized = fullName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "repo-docs";
}
