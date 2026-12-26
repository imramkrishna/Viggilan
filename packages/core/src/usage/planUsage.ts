import { eq } from "drizzle-orm";
import { withOrgContext, workspaceSubscriptions } from "../db";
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
    // What the dashboard shows about the Dodo subscription (no IDs). None before the first payment.
    const [subscription] = await tx
      .select({
        status: workspaceSubscriptions.status,
        cancelAtPeriodEnd: workspaceSubscriptions.cancelAtPeriodEnd,
        currentPeriodEnd: workspaceSubscriptions.currentPeriodEnd,
      })
      .from(workspaceSubscriptions)
      .where(eq(workspaceSubscriptions.orgId, orgId));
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
      subscription: subscription ?? null,
    };
  });
}

export type PlanUsage = Awaited<ReturnType<typeof getPlanUsage>>;
