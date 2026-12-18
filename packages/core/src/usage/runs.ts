/**
 * Counting investigations (Spec 15, sections 2.2 and 2.5). One incident uses one of the month's
 * investigations, however many follow-up questions are asked about it, and gets at most
 * `MAX_RUNS_PER_INCIDENT` AI runs.
 */
import { and, count, eq, sql } from "drizzle-orm";
import { investigationRuns, withOrgContext, type DbTransaction, type PlanName } from "../db";
import { PlanLimitError } from "../errors";
import { countInvestigations, lockOrgPlan, readOrgPlan } from "./counts";
import { currentPeriod, monthName, type Period } from "./period";
import { MAX_RUNS_PER_INCIDENT, PLANS } from "./plans";

/**
 * Records a new run of the investigation graph and decides whether it uses one of the month's
 * investigations: an incident's first run does, its follow-ups don't. Throws `PlanLimitError`
 * when the incident has used its runs or the workspace its investigations.
 * Locks the workspace's row first, so two runs can't both take the last investigation.
 */
export async function startInvestigationRun(run: { orgId: string; incidentId: string; threadId: string }) {
  await withOrgContext(run.orgId, async (tx) => {
    const plan = await lockOrgPlan(tx, run.orgId);
    const counted = await countsAsInvestigation(tx, plan, run.orgId, run.incidentId);
    await tx.insert(investigationRuns).values({ ...run, counted });
  });
}

/**
 * The same check as `startInvestigationRun`, without the lock or the insert. Callers run it before
 * creating anything, so a refused request leaves nothing behind. `incidentId` is null for a new incident.
 */
export async function checkInvestigationAllowed(orgId: string, incidentId: string | null) {
  await withOrgContext(orgId, async (tx) => {
    await countsAsInvestigation(tx, await readOrgPlan(tx, orgId), orgId, incidentId);
  });
}

/**
 * Marks the run finished. A failed run stops counting, so its incident counts when a later
 * run on it succeeds instead.
 */
export async function finishInvestigationRun(
  orgId: string,
  threadId: string,
  status: "succeeded" | "failed"
) {
  await withOrgContext(orgId, async (tx) => {
    await tx
      .update(investigationRuns)
      .set({ status, finishedAt: new Date(), ...(status === "failed" && { counted: false }) })
      .where(and(eq(investigationRuns.orgId, orgId), eq(investigationRuns.threadId, threadId)));
  });
}

/**
 * Whether a new run on this incident uses one of the month's investigations.
 * Throws `PlanLimitError` when the run isn't allowed at all.
 */
async function countsAsInvestigation(
  tx: DbTransaction,
  plan: PlanName,
  orgId: string,
  incidentId: string | null
): Promise<boolean> {
  if (incidentId) {
    const runs = await incidentRuns(tx, orgId, incidentId);
    if (runs.total >= MAX_RUNS_PER_INCIDENT) {
      throw new PlanLimitError(
        `This incident has used its ${MAX_RUNS_PER_INCIDENT} AI runs. Start a new evaluation to continue.`
      );
    }
    if (runs.counted > 0) return false; // a follow-up: the incident already counted
  }

  const period = currentPeriod();
  const limit = PLANS[plan].investigationsPerMonth;
  if ((await countInvestigations(tx, orgId, period)) >= limit) {
    throw new PlanLimitError(investigationsUsedMessage(limit, period));
  }
  return true;
}

/** The incident's runs, failed ones included, and how many of them count. */
async function incidentRuns(tx: DbTransaction, orgId: string, incidentId: string) {
  const [row] = await tx
    .select({
      total: count(),
      counted: sql<number>`count(*) filter (where ${investigationRuns.counted})`.mapWith(Number),
    })
    .from(investigationRuns)
    .where(and(eq(investigationRuns.orgId, orgId), eq(investigationRuns.incidentId, incidentId)));
  return { total: row?.total ?? 0, counted: row?.counted ?? 0 };
}

/** e.g. "This workspace has used all 10 investigations for December. The count resets on 1 January (UTC)." */
function investigationsUsedMessage(limit: number, period: Period): string {
  return (
    `This workspace has used all ${limit} investigations for ${monthName(period.start)}. ` +
    `The count resets on 1 ${monthName(period.end)} (UTC).`
  );
}
