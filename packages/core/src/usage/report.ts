import { and, count, eq, gte, lt, sql } from "drizzle-orm";
import { investigationRuns, llmUsage, orgs, withOrgContext, type DbTransaction } from "../db";
import { countInvestigations, countMonitoredServices } from "./counts";
import type { Period } from "./period";

/**
 * One workspace's line in `pnpm usage:report` (Spec 15, section 2.6), for choosing the plans' limits.
 * Costs are in US dollars and stay internal: customers only ever see counts.
 */
export async function getUsageReport(orgId: string, period: Period) {
  return withOrgContext(orgId, async (tx) => {
    const [org] = await tx
      .select({ name: orgs.name, plan: orgs.plan })
      .from(orgs)
      .where(eq(orgs.id, orgId));
    const investigations = await countInvestigations(tx, orgId, period);
    const runs = await countRuns(tx, orgId, period);
    const perInvestigation = await investigationCosts(tx, orgId, period);
    const calls = await callCosts(tx, orgId, period);

    return {
      workspace: org?.name ?? orgId,
      plan: org?.plan ?? null,
      monitoredServices: await countMonitoredServices(tx, orgId),
      investigations,
      runsPerInvestigation: investigations > 0 ? runs / investigations : null,
      averageCostPerInvestigation: perInvestigation.average,
      highestCostPerInvestigation: perInvestigation.highest,
      indexingCost: calls.indexing,
      totalCost: calls.total,
      /** Calls whose response had no cost. A high number means the totals are too low. */
      callsWithoutCost: calls.withoutCost,
    };
  });
}

export type UsageReport = Awaited<ReturnType<typeof getUsageReport>>;

/** Runs that started in the period, failed ones and follow-ups included. */
async function countRuns(tx: DbTransaction, orgId: string, period: Period) {
  const [row] = await tx
    .select({ runs: count() })
    .from(investigationRuns)
    .where(
      and(
        eq(investigationRuns.orgId, orgId),
        gte(investigationRuns.startedAt, period.start),
        lt(investigationRuns.startedAt, period.end)
      )
    );
  return row?.runs ?? 0;
}

/**
 * The average and highest cost of the period's investigations. An investigation costs what every
 * run on its incident cost, follow-ups included. If its incident was deleted, only its own run is left.
 */
async function investigationCosts(tx: DbTransaction, orgId: string, period: Period) {
  const { rows } = await tx.execute<{ average: number | null; highest: number | null }>(sql`
    select avg(cost)::float8 as average, max(cost)::float8 as highest
    from (
      select sum(llm_call.cost_usd) as cost
      from investigation_runs counted_run
      join investigation_runs run
        on run.org_id = counted_run.org_id
        and (run.incident_id = counted_run.incident_id or run.id = counted_run.id)
      left join llm_usage llm_call
        on llm_call.org_id = counted_run.org_id and llm_call.thread_id = run.thread_id
      where counted_run.org_id = ${orgId}
        and counted_run.counted
        and counted_run.started_at >= ${period.start}
        and counted_run.started_at < ${period.end}
      group by counted_run.id
    ) per_investigation
  `);
  return { average: rows[0]?.average ?? null, highest: rows[0]?.highest ?? null };
}

/** Every call's cost in the period, indexing's share, and the calls that came back without a cost. */
async function callCosts(tx: DbTransaction, orgId: string, period: Period) {
  const [row] = await tx
    .select({
      total: sql<number>`coalesce(sum(${llmUsage.costUsd}), 0)::float8`,
      indexing: sql<number>`coalesce(sum(${llmUsage.costUsd}) filter (where ${llmUsage.purpose} = 'embedDocs'), 0)::float8`,
      withoutCost: sql<number>`count(*) filter (where ${llmUsage.costUsd} is null)`.mapWith(Number),
    })
    .from(llmUsage)
    .where(
      and(
        eq(llmUsage.orgId, orgId),
        gte(llmUsage.createdAt, period.start),
        lt(llmUsage.createdAt, period.end)
      )
    );
  return { total: row?.total ?? 0, indexing: row?.indexing ?? 0, withoutCost: row?.withoutCost ?? 0 };
}
