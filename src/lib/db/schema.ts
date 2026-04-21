import { sql } from "drizzle-orm";
import {
  bigserial,
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const repoDocsHubSchema = pgSchema("repo_docs_hub");

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
};

export const syncRunStatusEnum = repoDocsHubSchema.enum("sync_run_status", [
  "queued",
  "running",
  "success",
  "failed",
  "partial_success",
]);

export const syncTriggerTypeEnum = repoDocsHubSchema.enum("sync_trigger_type", [
  "bootstrap",
  "webhook",
  "manual",
  "scheduled",
]);

export const documentStatusEnum = repoDocsHubSchema.enum("document_status", [
  "active",
  "deleted",
]);

export const assetTypeEnum = repoDocsHubSchema.enum("asset_type", [
  "image",
  "pdf",
  "other",
]);

export const webhookStatusEnum = repoDocsHubSchema.enum("webhook_status", [
  "received",
  "queued",
  "processed",
  "ignored",
  "failed",
]);

export const githubInstallations = repoDocsHubSchema.table(
  "github_installations",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    githubInstallationId: bigint("github_installation_id", {
      mode: "number",
    }).notNull(),
    accountLogin: text("account_login").notNull(),
    accountType: text("account_type").notNull(),
    permissionsJson: jsonb("permissions_json")
      .$type<Record<string, string>>()
      .default(sql`'{}'::jsonb`)
      .notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("github_installations_github_installation_id_uidx").on(
      table.githubInstallationId,
    ),
  ],
);

export const repositories = repoDocsHubSchema.table(
  "repositories",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    githubRepoId: bigint("github_repo_id", { mode: "number" }).notNull(),
    installationId: bigint("installation_id", { mode: "number" })
      .references(() => githubInstallations.githubInstallationId, {
        onDelete: "restrict",
        onUpdate: "cascade",
      })
      .notNull(),
    owner: text("owner").notNull(),
    name: text("name").notNull(),
    fullName: text("full_name").notNull(),
    repoKey: text("repo_key").notNull(),
    defaultBranch: text("default_branch").notNull(),
    trackedBranch: text("tracked_branch").notNull(),
    docsPath: text("docs_path").default("docs").notNull(),
    enabled: boolean("enabled").default(true).notNull(),
    lastSyncedCommit: text("last_synced_commit"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("repositories_github_repo_id_tracked_branch_uidx").on(
      table.githubRepoId,
      table.trackedBranch,
    ),
    uniqueIndex("repositories_full_name_tracked_branch_uidx").on(
      table.fullName,
      table.trackedBranch,
    ),
    uniqueIndex("repositories_repo_key_uidx").on(table.repoKey),
    index("repositories_installation_id_idx").on(table.installationId),
    index("repositories_enabled_idx").on(table.enabled),
  ],
);

export const syncRuns = repoDocsHubSchema.table(
  "sync_runs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    repositoryId: bigint("repository_id", { mode: "number" })
      .references(() => repositories.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      })
      .notNull(),
    triggerType: syncTriggerTypeEnum("trigger_type").notNull(),
    requestId: text("request_id"),
    beforeSha: text("before_sha"),
    afterSha: text("after_sha"),
    targetBranch: text("target_branch").notNull(),
    status: syncRunStatusEnum("status").default("queued").notNull(),
    changedDocsCount: integer("changed_docs_count").default(0).notNull(),
    changedAssetsCount: integer("changed_assets_count").default(0).notNull(),
    deletedDocsCount: integer("deleted_docs_count").default(0).notNull(),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("sync_runs_repository_id_idx").on(table.repositoryId),
    index("sync_runs_status_idx").on(table.status),
  ],
);

export const documents = repoDocsHubSchema.table(
  "documents",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    repositoryId: bigint("repository_id", { mode: "number" })
      .references(() => repositories.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      })
      .notNull(),
    branch: text("branch").notNull(),
    sourcePath: text("source_path").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    frontmatterJson: jsonb("frontmatter_json")
      .$type<Record<string, unknown>>()
      .default(sql`'{}'::jsonb`)
      .notNull(),
    bodyMd: text("body_md").notNull(),
    bodyHtml: text("body_html").notNull(),
    tocJson: jsonb("toc_json")
      .$type<Array<Record<string, unknown>>>()
      .default(sql`'[]'::jsonb`)
      .notNull(),
    searchText: text("search_text").notNull(),
    blobSha: text("blob_sha").notNull(),
    contentHash: text("content_hash").notNull(),
    status: documentStatusEnum("status").default("active").notNull(),
    lastSyncRunId: bigint("last_sync_run_id", { mode: "number" }).references(
      () => syncRuns.id,
      {
        onDelete: "set null",
        onUpdate: "cascade",
      },
    ),
    updatedFromCommit: text("updated_from_commit"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("documents_repo_branch_source_path_uidx").on(
      table.repositoryId,
      table.branch,
      table.sourcePath,
    ),
    uniqueIndex("documents_repo_branch_slug_uidx").on(
      table.repositoryId,
      table.branch,
      table.slug,
    ),
    index("documents_repository_id_idx").on(table.repositoryId),
    index("documents_status_idx").on(table.status),
  ],
);

export const documentAssets = repoDocsHubSchema.table(
  "document_assets",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    repositoryId: bigint("repository_id", { mode: "number" })
      .references(() => repositories.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      })
      .notNull(),
    branch: text("branch").notNull(),
    sourcePath: text("source_path").notNull(),
    assetType: assetTypeEnum("asset_type").default("other").notNull(),
    mimeType: text("mime_type"),
    blobSha: text("blob_sha"),
    sizeBytes: integer("size_bytes"),
    status: documentStatusEnum("status").default("active").notNull(),
    lastSyncRunId: bigint("last_sync_run_id", { mode: "number" }).references(
      () => syncRuns.id,
      {
        onDelete: "set null",
        onUpdate: "cascade",
      },
    ),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("document_assets_repo_branch_source_path_uidx").on(
      table.repositoryId,
      table.branch,
      table.sourcePath,
    ),
    index("document_assets_repository_id_idx").on(table.repositoryId),
  ],
);

export const webhookDeliveries = repoDocsHubSchema.table(
  "webhook_deliveries",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    deliveryId: text("delivery_id").notNull(),
    eventName: text("event_name").notNull(),
    repositoryFullName: text("repository_full_name"),
    payloadHash: text("payload_hash"),
    status: webhookStatusEnum("status").default("received").notNull(),
    errorMessage: text("error_message"),
    receivedAt: timestamp("received_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("webhook_deliveries_delivery_id_uidx").on(table.deliveryId),
    index("webhook_deliveries_status_idx").on(table.status),
  ],
);

export type Repository = typeof repositories.$inferSelect;
export type NewRepository = typeof repositories.$inferInsert;
