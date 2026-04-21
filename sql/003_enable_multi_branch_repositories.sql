SET search_path TO repo_docs_hub, public;

BEGIN;

-- Backward-compatible cleanup for old single-repo uniqueness constraints.
DROP INDEX IF EXISTS repositories_github_repo_id_uidx;
DROP INDEX IF EXISTS repositories_full_name_uidx;

-- New uniqueness model: allow one repository to be configured per tracked branch.
CREATE UNIQUE INDEX IF NOT EXISTS repositories_github_repo_id_tracked_branch_uidx
  ON repositories (github_repo_id, tracked_branch);

CREATE UNIQUE INDEX IF NOT EXISTS repositories_full_name_tracked_branch_uidx
  ON repositories (full_name, tracked_branch);

COMMIT;
