import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import { DOCS_SYNC_QUEUE, type DocsSyncJobData } from "../queues/types";
import { queueAllDocSyncs, syncRepoDocs } from "../jobs/syncRepoDocs";

export const docsSyncWorker = new Worker<DocsSyncJobData>(
  DOCS_SYNC_QUEUE,
  (job) => (job.data.kind === "all" ? queueAllDocSyncs() : syncRepoDocs(job.data)),
  { connection: redisConnection, concurrency: 5 }, // up to 5 services at once
);

docsSyncWorker.on("failed", (job, err) => {
  const what = job?.data.kind === "service" ? `service ${job.data.serviceId}` : "the scheduled run";
  console.error(`[Docs] Sync failed for ${what}:`, err.message);
});

console.log("👷 Docs Sync Worker is running and waiting for jobs.");
