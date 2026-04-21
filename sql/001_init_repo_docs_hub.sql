CREATE SCHEMA IF NOT EXISTS repo_docs_hub;
SET search_path TO repo_docs_hub, public;

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sync_run_status') THEN
    CREATE TYPE sync_run_status AS ENUM (
      'queued',
      'running',
      'success',
      'failed',
      'partial_success'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sync_trigger_type') THEN
    CREATE TYPE sync_trigger_type AS ENUM (
      'bootstrap',
      'webhook',
      'manual',
      'scheduled'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_status') THEN
    CREATE TYPE document_status AS ENUM (
      'active',
      'deleted'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'asset_type') THEN
    CREATE TYPE asset_type AS ENUM (
      'image',
      'pdf',
      'other'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'webhook_status') THEN
    CREATE TYPE webhook_status AS ENUM (
      'received',
      'queued',
      'processed',
      'ignored',
      'failed'
    );
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS github_installations (
  id BIGSERIAL PRIMARY KEY,
  github_installation_id BIGINT NOT NULL,
  account_login TEXT NOT NULL,
  account_type TEXT NOT NULL,
  permissions_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS github_installations_github_installation_id_uidx
  ON github_installations (github_installation_id);

CREATE TABLE IF NOT EXISTS repositories (
  id BIGSERIAL PRIMARY KEY,
  github_repo_id BIGINT NOT NULL,
  installation_id BIGINT NOT NULL,
  owner TEXT NOT NULL,
  name TEXT NOT NULL,
  full_name TEXT NOT NULL,
  repo_key TEXT NOT NULL,
  default_branch TEXT NOT NULL,
  tracked_branch TEXT NOT NULL,
  docs_path TEXT NOT NULL DEFAULT 'docs',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_synced_commit TEXT,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT repositories_installation_id_github_installations_github_installation_id_fk
    FOREIGN KEY (installation_id)
    REFERENCES github_installations (github_installation_id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS repositories_github_repo_id_tracked_branch_uidx
  ON repositories (github_repo_id, tracked_branch);

CREATE UNIQUE INDEX IF NOT EXISTS repositories_full_name_tracked_branch_uidx
  ON repositories (full_name, tracked_branch);

CREATE UNIQUE INDEX IF NOT EXISTS repositories_repo_key_uidx
  ON repositories (repo_key);

CREATE INDEX IF NOT EXISTS repositories_installation_id_idx
  ON repositories (installation_id);

CREATE INDEX IF NOT EXISTS repositories_enabled_idx
  ON repositories (enabled);

CREATE TABLE IF NOT EXISTS sync_runs (
  id BIGSERIAL PRIMARY KEY,
  repository_id BIGINT NOT NULL,
  trigger_type sync_trigger_type NOT NULL,
  request_id TEXT,
  before_sha TEXT,
  after_sha TEXT,
  target_branch TEXT NOT NULL,
  status sync_run_status NOT NULL DEFAULT 'queued',
  changed_docs_count INTEGER NOT NULL DEFAULT 0,
  changed_assets_count INTEGER NOT NULL DEFAULT 0,
  deleted_docs_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sync_runs_repository_id_repositories_id_fk
    FOREIGN KEY (repository_id)
    REFERENCES repositories (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS sync_runs_repository_id_idx
  ON sync_runs (repository_id);

CREATE INDEX IF NOT EXISTS sync_runs_status_idx
  ON sync_runs (status);

CREATE TABLE IF NOT EXISTS documents (
  id BIGSERIAL PRIMARY KEY,
  repository_id BIGINT NOT NULL,
  branch TEXT NOT NULL,
  source_path TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT,
  frontmatter_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  body_md TEXT NOT NULL,
  body_html TEXT NOT NULL,
  toc_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  search_text TEXT NOT NULL,
  blob_sha TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  status document_status NOT NULL DEFAULT 'active',
  last_sync_run_id BIGINT,
  updated_from_commit TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT documents_repository_id_repositories_id_fk
    FOREIGN KEY (repository_id)
    REFERENCES repositories (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT documents_last_sync_run_id_sync_runs_id_fk
    FOREIGN KEY (last_sync_run_id)
    REFERENCES sync_runs (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS documents_repo_branch_source_path_uidx
  ON documents (repository_id, branch, source_path);

CREATE UNIQUE INDEX IF NOT EXISTS documents_repo_branch_slug_uidx
  ON documents (repository_id, branch, slug);

CREATE INDEX IF NOT EXISTS documents_repository_id_idx
  ON documents (repository_id);

CREATE INDEX IF NOT EXISTS documents_status_idx
  ON documents (status);

CREATE TABLE IF NOT EXISTS document_assets (
  id BIGSERIAL PRIMARY KEY,
  repository_id BIGINT NOT NULL,
  branch TEXT NOT NULL,
  source_path TEXT NOT NULL,
  asset_type asset_type NOT NULL DEFAULT 'other',
  mime_type TEXT,
  blob_sha TEXT,
  size_bytes INTEGER,
  status document_status NOT NULL DEFAULT 'active',
  last_sync_run_id BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT document_assets_repository_id_repositories_id_fk
    FOREIGN KEY (repository_id)
    REFERENCES repositories (id)
    ON DELETE CASCADE
    ON UPDATE CASCADE,
  CONSTRAINT document_assets_last_sync_run_id_sync_runs_id_fk
    FOREIGN KEY (last_sync_run_id)
    REFERENCES sync_runs (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS document_assets_repo_branch_source_path_uidx
  ON document_assets (repository_id, branch, source_path);

CREATE INDEX IF NOT EXISTS document_assets_repository_id_idx
  ON document_assets (repository_id);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id BIGSERIAL PRIMARY KEY,
  delivery_id TEXT NOT NULL,
  event_name TEXT NOT NULL,
  repository_full_name TEXT,
  payload_hash TEXT,
  status webhook_status NOT NULL DEFAULT 'received',
  error_message TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS webhook_deliveries_delivery_id_uidx
  ON webhook_deliveries (delivery_id);

CREATE INDEX IF NOT EXISTS webhook_deliveries_status_idx
  ON webhook_deliveries (status);

COMMIT;
