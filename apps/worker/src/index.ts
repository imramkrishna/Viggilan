import { pool } from "@viggilan/core";
import { redisConnection } from "./config/redis";
import { docsSyncWorker } from "./workers/docsSyncWorker";
import { injestionWorker } from "./workers/injestionWorker";
import { investigateWorker } from "./workers/investigateWorker";
import { monitorWorker } from "./workers/monitorWorker";
import { restoreMonitoringSchedules, startDocsSyncSchedule } from "./queues";

restoreMonitoringSchedules()
  .then(() => console.log("[Monitor] Schedules restored from the database."))
  .catch((err) => console.error("[Monitor] Couldn't restore schedules:", err));

startDocsSyncSchedule().catch((err) => console.error("[Docs] Couldn't start the sync schedule:", err));

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[Worker] Received ${signal}, draining active jobs...`);
  await Promise.allSettled([
    injestionWorker.close(),
    monitorWorker.close(),
    investigateWorker.close(),
    docsSyncWorker.close(),
  ]);
  await redisConnection.quit().catch(() => {});
  await pool.end().catch(() => {});
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
