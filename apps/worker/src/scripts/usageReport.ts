/**
 * `pnpm usage:report [YYYY-MM]`: one line per workspace with its investigations and AI costs for a
 * month (this month by default), for choosing the plans' limits (Spec 15, section 2.6).
 * Compare its total with OpenRouter's activity page: calls that time out aren't recorded but may be charged.
 */
import { currentPeriod, getUsageReport, listOrgIds, pool, type UsageReport } from "@viggilan/core";

/** The month named on the command line, or this month. */
function periodFromArgs() {
  const month = process.argv[2];
  if (!month) return currentPeriod();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error(`Expected a month like 2026-12, got "${month}".`);
  }
  return currentPeriod(new Date(`${month}-01T00:00:00Z`));
}

function dollars(amount: number | null) {
  return amount === null ? "—" : `$${amount.toFixed(4)}`;
}

function toRow(report: UsageReport) {
  return {
    workspace: report.workspace,
    plan: report.plan,
    "monitored services": report.monitoredServices,
    investigations: report.investigations,
    "runs / investigation": report.runsPerInvestigation?.toFixed(1) ?? "—",
    "avg $ / investigation": dollars(report.averageCostPerInvestigation),
    "max $ / investigation": dollars(report.highestCostPerInvestigation),
    "indexing $": dollars(report.indexingCost),
    "total $": dollars(report.totalCost),
    "calls with no cost": report.callsWithoutCost,
  };
}

async function main() {
  const period = periodFromArgs();
  // Row-level security blocks cross-workspace queries, so each workspace is read in its own context.
  const reports: UsageReport[] = [];
  for (const orgId of await listOrgIds()) reports.push(await getUsageReport(orgId, period));

  const total = reports.reduce((sum, report) => sum + report.totalCost, 0);
  console.log(`AI usage for ${period.start.toISOString().slice(0, 7)} (UTC)`);
  console.table(reports.map(toRow));
  const workspaces = reports.length === 1 ? "workspace" : "workspaces";
  console.log(`Total: ${dollars(total)} across ${reports.length} ${workspaces}.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
