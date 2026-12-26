import { eq } from "drizzle-orm";
import { workspaceSubscriptions, withOrgContext } from "../db";
import { readOrgPlan } from "../usage/counts";

/** The workspace's plan and its billing row. The row is null until Dodo's first webhook for the workspace. */
export async function getWorkspaceBilling(orgId: string) {
  return withOrgContext(orgId, async (tx) => {
    const plan = await readOrgPlan(tx, orgId);
    const [subscription] = await tx
      .select()
      .from(workspaceSubscriptions)
      .where(eq(workspaceSubscriptions.orgId, orgId));
    return { plan, subscription: subscription ?? null };
  });
}

/** Saves the workspace's Dodo customer, so every checkout and the billing portal use the same one. */
export async function saveDodoCustomer(orgId: string, dodoCustomerId: string) {
  return withOrgContext(orgId, async (tx) => {
    await tx
      .insert(workspaceSubscriptions)
      .values({ orgId, dodoCustomerId })
      .onConflictDoUpdate({
        target: workspaceSubscriptions.orgId,
        set: { dodoCustomerId, updatedAt: new Date() },
      });
  });
}
