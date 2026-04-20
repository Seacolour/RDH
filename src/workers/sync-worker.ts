import { config } from "dotenv";

import {Worker} from "bullmq";

import {createBullConnection} from "../lib/queue/connection";
import {
    REPOSITORY_SYNC_JOB_NAME,
    REPOSITORY_SYNC_QUEUE_NAME,
    repositorySyncJobSchema,
} from "../lib/queue/repository-sync";
import {processRepositorySyncJob} from "../lib/sync/process-repository-sync";

config({ path: ".env.local" });
config();

async function bootstrapWorker() {
    const worker = new Worker(
        REPOSITORY_SYNC_QUEUE_NAME,
        async (job) => {
            if (job.name !== REPOSITORY_SYNC_JOB_NAME) {
                throw new Error(`Unsupported job: ${job.name}`);
            }

            const payload = repositorySyncJobSchema.parse(job.data);
            return processRepositorySyncJob(payload);
        },
        {
            concurrency: 2,
            connection: createBullConnection(),
        },
    );

    worker.on("completed", (job) => {
        console.log(`[sync-worker] completed ${job.name}#${job.id}`);
    });

    worker.on("failed", (job, error) => {
        console.error(`[sync-worker] failed ${job?.name}#${job?.id}`, error);
    });

    await worker.waitUntilReady();
    console.log("[sync-worker] ready");
}

bootstrapWorker().catch((error) => {
    console.error("[sync-worker] boot failed", error);
    process.exit(1);
});
