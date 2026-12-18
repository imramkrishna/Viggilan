import type { PlanName } from "../db";

export interface Plan {
  label: string;
  monitoredServices: number;
  investigationsPerMonth: number;
}

/**
 * Each plan's limits (Spec 15, section 2.1). The database stores only the plan's name.
 * These are starting guesses: Phase 1's `pnpm usage:report` data replaces them.
 */
export const PLANS: Record<PlanName, Plan> = {
  free: { label: "Free", monitoredServices: 1, investigationsPerMonth: 10 },
  pro: { label: "Pro", monitoredServices: 10, investigationsPerMonth: 100 },
  team: { label: "Team", monitoredServices: 30, investigationsPerMonth: 500 },
};

/** AI runs per incident on every plan: the first run plus 9 follow-up questions. */
export const MAX_RUNS_PER_INCIDENT = 10;
