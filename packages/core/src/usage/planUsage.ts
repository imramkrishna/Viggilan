import { withOrgContext } from "../db";
import {
  countInvestigations,
  countMonitoredServices,
  countServices,
  countUploadedDocuments,
  readOrgPlan,
} from "./counts";
import { currentPeriod } from "./period";
import { PLANS } from "./plans";

/** The workspace's plan and how much of it is used, for `GET /api/usage`. Never includes costs. */
export async function getPlanUsage(orgId: string) {
  return withOrgContext(orgId, async (tx) => {
    const plan = await readOrgPlan(tx, orgId);
    const period = currentPeriod();
    return {
      plan,
      resetsAt: period.end.toISOString(),
      investigations: {
        used: await countInvestigations(tx, orgId, period),
        limit: PLANS[plan].investigationsPerMonth,
      },
      monitoredServices: {
        used: await countMonitoredServices(tx, orgId),
        limit: PLANS[plan].monitoredServices,
      },
      services: {
        used: await countServices(tx, orgId),
        limit: PLANS[plan].maxServices,
      },
      documents: {
        used: await countUploadedDocuments(tx, orgId),
        limit: PLANS[plan].maxDocuments,
      },
    };
  });
}

export type PlanUsage = Awaited<ReturnType<typeof getPlanUsage>>;
