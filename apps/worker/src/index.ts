import "./workers/injestionWorker";
import "./workers/monitorWorker";
import "./workers/investigateWorker";
import "./workers/docsSyncWorker";
import { restoreMonitoringSchedules, startDocsSyncSchedule } from "./queues";

restoreMonitoringSchedules()
  .then(() => console.log("[Monitor] Schedules restored from the database."))
  .catch((err) => console.error("[Monitor] Couldn't restore schedules:", err));

startDocsSyncSchedule().catch((err) => console.error("[Docs] Couldn't start the sync schedule:", err));
