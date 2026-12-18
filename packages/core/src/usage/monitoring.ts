import { and, eq } from "drizzle-orm";
import { opsServices, type DbTransaction } from "../db";
import { PlanLimitError } from "../errors";
import { countMonitoredServices, lockOrgPlan } from "./counts";
import { PLANS } from "./plans";

/**
 * Throws `PlanLimitError` when turning on monitoring for this service would go over the plan.
 * A service that's already monitored can always be saved, even after a downgrade.
 * Locks the workspace's row first, so two services can't both take the last slot.
 */
export async function assertCanMonitorService(tx: DbTransaction, orgId: string, serviceName: string) {
  const plan = PLANS[await lockOrgPlan(tx, orgId)];

  const [existing] = await tx
    .select({ monitoringEnabled: opsServices.monitoringEnabled })
    .from(opsServices)
    .where(and(eq(opsServices.orgId, orgId), eq(opsServices.name, serviceName)))
    .limit(1);
  if (existing?.monitoringEnabled) return;

  const limit = plan.monitoredServices;
  if ((await countMonitoredServices(tx, orgId)) >= limit) {
    throw new PlanLimitError(
      `The ${plan.label} plan monitors ${limit} ${limit === 1 ? "service" : "services"}. ` +
        "Turn off monitoring for another service first."
    );
  }
}
