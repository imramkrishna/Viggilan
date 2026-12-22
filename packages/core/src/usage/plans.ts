import type { PlanName } from "../db";

export interface Plan {
  label: string;
  monitoredServices: number;
  maxServices: number;
  investigationsPerMonth: number;
  maxDocuments: number;
}

/**
 * Each plan's limits (Spec 15, section 2.1). The database stores only the plan's name.
 * These are starting guesses: Phase 1's `pnpm usage:report` data replaces them.
 */
export const PLANS: Record<PlanName, Plan> = {
  free: {
    label: "Free",
    monitoredServices: 1,
    maxServices: 3,
    investigationsPerMonth: 10,
    maxDocuments: 5,
  },
  pro: {
    label: "Pro",
    monitoredServices: 10,
    maxServices: 20,
    investigationsPerMonth: 100,
    maxDocuments: 50,
  },
  team: {
    label: "Team",
    monitoredServices: 30,
    maxServices: 60,
    investigationsPerMonth: 500,
    maxDocuments: 200,
  },
};

/** AI runs per incident on every plan: the first run plus 9 follow-up questions. */
export const MAX_RUNS_PER_INCIDENT = 10;

/** Per-document & repo-sync caps so a single huge upload or repo can't burn unbounded embedding tokens. */
export const MAX_PDF_PAGES = 100;
export const MAX_CHUNKS_PER_DOCUMENT = 200;
export const MAX_REPO_DOCS_PER_SERVICE = 25;
export const MAX_REPO_DOC_BYTES = 200 * 1024;
