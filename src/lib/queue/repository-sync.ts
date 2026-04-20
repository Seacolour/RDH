import { Queue } from "bullmq";
import { z } from "zod";

import { createBullConnection } from "./connection";

export const REPOSITORY_SYNC_QUEUE_NAME = "repository-sync";
export const REPOSITORY_SYNC_JOB_NAME = "sync-repository";

export const repositorySyncJobSchema = z.object({
  repositoryId: z.number().int().positive().optional(),
  installationId: z.number().int().positive(),
  githubRepoId: z.number().int().positive(),
  owner: z.string().min(1),
  name: z.string().min(1),
  fullName: z.string().min(1),
  ref: z.string().min(1),
  beforeSha: z.string().optional(),
  afterSha: z.string().optional(),
  trigger: z.enum(["bootstrap", "webhook", "manual", "scheduled"]),
  deliveryId: z.string().optional(),
  requestId: z.string().optional(),
});

export type RepositorySyncJobPayload = z.infer<typeof repositorySyncJobSchema>;

declare global {
  var __repoDocsHubRepositorySyncQueue:
    | Queue<RepositorySyncJobPayload>
    | undefined;
}

export function getRepositorySyncQueue() {
  if (!globalThis.__repoDocsHubRepositorySyncQueue) {
    globalThis.__repoDocsHubRepositorySyncQueue =
      new Queue<RepositorySyncJobPayload>(REPOSITORY_SYNC_QUEUE_NAME, {
        connection: createBullConnection(),
        defaultJobOptions: {
          attempts: 5,
          backoff: {
            type: "exponential",
            delay: 1_000,
          },
          removeOnComplete: 100,
          removeOnFail: 500,
        },
      });
  }

  return globalThis.__repoDocsHubRepositorySyncQueue;
}

export async function enqueueRepositorySyncJob(
  input: RepositorySyncJobPayload,
) {
  const payload = repositorySyncJobSchema.parse(input);
  const queue = getRepositorySyncQueue();

  return queue.add(REPOSITORY_SYNC_JOB_NAME, payload, {
    jobId: payload.deliveryId
      ? `${payload.fullName}:${payload.deliveryId}`
      : payload.requestId,
  });
}
