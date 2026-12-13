export const INJESTION_QUEUE = "injestion-queue";
export const MONITOR_QUEUE = "monitor-logs";
export const INVESTIGATE_QUEUE = "investigate-incident";
export const DOCS_SYNC_QUEUE = "docs-sync";

/**
 * "service": bring one service's repo docs up to date.
 * "all": the 15-minute schedule; it queues a "service" job for every service with a repo.
 */
export type DocsSyncJobData =
  | { kind: "service"; orgId: string; serviceId: string }
  | { kind: "all" };

export interface MonitorJobData {
  orgId: string;
}
export interface IngestionJobData {
  documentUrl: string;
  documentId: string;
  orgId: string;
}
export interface InvestigateJobData {
  orgId: string;
  incidentId: string;
  /** The agent's question, built only from the signal's structured fields. */
  prompt: string;
}
