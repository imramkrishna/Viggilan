import { eq } from "drizzle-orm";
import type { Subscription, UnwrapWebhookEvent } from "dodopayments/resources";
import { billingWebhookEvents, orgs, withOrgContext, workspaceSubscriptions, type PlanName } from "../db";
import { lockOrgPlan } from "../usage/counts";
import { dodo, planForProductId } from "./dodo";

/**
 * Checks a webhook really came from Dodo and returns its event. Throws if the signature doesn't match.
 * Pass the raw body, never re-serialized JSON: the signature covers the exact bytes Dodo sent.
 */
export function verifyDodoWebhook(
  rawBody: string,
  headers: { "webhook-id": string; "webhook-signature": string; "webhook-timestamp": string }
) {
  return dodo.webhooks.unwrap(rawBody, { headers });
}

/**
 * The plan a subscription's status gives the workspace. It goes by the status, not the event's
 * name, so whichever subscription event arrives (renewed, updated, plan_changed...) the plan comes out right.
 */
export function planAfter(status: string, productId: string, currentPlan: PlanName): PlanName {
  if (status === "active") return planForProductId(productId);
  if (status === "cancelled" || status === "expired" || status === "paused") return "free";
  // on_hold / past_due: a renewal failed and Dodo is retrying it, so the paid plan stays for now.
  // pending / failed: the first payment never went through, so nothing changes.
  return currentPlan;
}

/**
 * Applies a Dodo webhook (already signature-checked) to its workspace, exactly once.
 * Returns what happened, for the log.
 */
export async function applyDodoWebhook(webhookId: string, event: UnwrapWebhookEvent) {
  // Only subscription events change plans. Others (payments, refunds...) are acknowledged and ignored.
  if (!event.type.startsWith("subscription.")) return "ignored";
  const subscription = event.data as Subscription;

  // createCheckout puts the workspace's ID in the metadata. Without it, we can't tell who paid.
  const orgId = subscription.metadata.orgId;
  if (typeof orgId !== "string") return "ignored: no orgId in metadata";

  const eventAt = new Date(event.timestamp);

  return withOrgContext(orgId, async (tx) => {
    // 1. Dodo retries webhooks. Record this one's ID; if it was already recorded, it's a repeat.
    const recorded = await tx
      .insert(billingWebhookEvents)
      .values({
        webhookId,
        eventType: event.type,
        orgId,
        dodoSubscriptionId: subscription.subscription_id,
        eventTimestamp: eventAt,
      })
      .onConflictDoNothing()
      .returning();
    if (recorded.length === 0) return "duplicate";

    // 2. Lock the workspace, so this webhook and any plan-limit checks running now take turns.
    const currentPlan = await lockOrgPlan(tx, orgId);

    // 3. Webhooks can arrive out of order. Skip one that's older than the last one applied.
    const [existing] = await tx
      .select()
      .from(workspaceSubscriptions)
      .where(eq(workspaceSubscriptions.orgId, orgId));
    if (existing?.lastWebhookAt && eventAt < existing.lastWebhookAt) return "stale";

    // 4. Save the subscription as Dodo sent it.
    const row = {
      orgId,
      dodoCustomerId: subscription.customer.customer_id,
      dodoSubscriptionId: subscription.subscription_id,
      dodoProductId: subscription.product_id,
      status: subscription.status,
      currentPeriodStart: new Date(subscription.previous_billing_date),
      currentPeriodEnd: new Date(subscription.next_billing_date),
      cancelAtPeriodEnd: subscription.cancel_at_next_billing_date,
      // Set once, on the first payment: it starts the 7-day refund window.
      firstPaidAt: existing?.firstPaidAt ?? (subscription.status === "active" ? new Date() : null),
      lastWebhookAt: eventAt,
      updatedAt: new Date(),
    };
    await tx
      .insert(workspaceSubscriptions)
      .values(row)
      .onConflictDoUpdate({ target: workspaceSubscriptions.orgId, set: row });

    // 5. Give the workspace the plan its subscription now allows.
    const newPlan = planAfter(subscription.status, subscription.product_id, currentPlan);
    if (newPlan !== currentPlan) {
      await tx.update(orgs).set({ plan: newPlan }).where(eq(orgs.id, orgId));
    }
    return "applied";
  });
}
