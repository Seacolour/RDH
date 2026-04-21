function normalizeRepoKeyPart(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

type BuildRepoKeyOptions = {
  trackedBranch?: string;
  defaultBranch?: string;
};

export function buildRepoKey(fullName: string, options?: BuildRepoKeyOptions) {
  const normalized = normalizeRepoKeyPart(fullName);
  const trackedBranch = options?.trackedBranch?.trim();
  const defaultBranch = options?.defaultBranch?.trim();

  if (
    trackedBranch &&
    (!defaultBranch || trackedBranch.toLowerCase() !== defaultBranch.toLowerCase())
  ) {
    const branchSuffix = normalizeRepoKeyPart(trackedBranch);

    if (branchSuffix) {
      return `${normalized || "repo-docs"}-${branchSuffix}`;
    }
  }

  return normalized || "repo-docs";
}
