import { InvalidInputError } from "../errors";
import { dodo, productIdForPlan, type PaidPlan } from "./dodo";
import { getWorkspaceBilling, saveDodoCustomer } from "./queries";

/**
 * Starts a Dodo checkout for a free workspace and returns the checkout page's URL.
 * It doesn't change the plan: Dodo's webhook does that once the payment goes through.
 */
export async function createCheckout(params: {
  orgId: string;
  plan: PaidPlan;
  email: string;
  name: string;
  returnUrl: string;
}) {
  const { plan, subscription } = await getWorkspaceBilling(params.orgId);

  // A paid workspace switches plans instead: a second checkout would start a second subscription.
  if (plan !== "free") {
    throw new InvalidInputError(`This workspace is already on the ${plan} plan.`);
  }

  // One Dodo customer per workspace: created on its first checkout, then reused. (Left to itself,
  // Dodo matches customers by email, and one admin's two workspaces would share a customer.)
  let customerId = subscription?.dodoCustomerId;
  if (!customerId) {
    const customer = await dodo.customers.create({
      email: params.email,
      name: params.name,
      metadata: { orgId: params.orgId },
    });
    customerId = customer.customer_id;
    await saveDodoCustomer(params.orgId, customerId);
  }

  // The plan stays "free" until Dodo's webhook arrives, so that alone doesn't prove nobody has paid.
  // Ask Dodo directly, so a delayed webhook or a second admin can't lead to paying twice.
  const live = await dodo.subscriptions.list({
    customer_id: customerId,
    statuses: ["active", "past_due", "on_hold", "paused"],
  });
  if (live.items.length > 0) {
    throw new InvalidInputError(
      "This workspace already has a subscription. If you just paid, it can take a minute to show up. " +
        "If a payment failed, update the payment method under Manage billing."
    );
  }

  const session = await dodo.checkoutSessions.create({
    product_cart: [{ product_id: productIdForPlan(params.plan), quantity: 1 }],
    customer: { customer_id: customerId },
    // Dodo copies this onto the subscription, so its webhooks tell us which workspace paid.
    metadata: { orgId: params.orgId },
    // Must be a full URL: Dodo redirects the browser here from its own site.
    return_url: params.returnUrl,
  });

  if (!session.checkout_url) throw new Error("Dodo didn't return a checkout URL.");
  return session.checkout_url;
}

/**
 * Moves a paid workspace between Pro and Team on its current subscription, from the next billing
 * date, as pricing.ts promises ("you keep your plan's limits until then"). Nothing is charged now:
 * the new plan's payment replaces the next renewal, and that webhook then updates the plan.
 */
export async function changeWorkspacePlan(orgId: string, newPlan: PaidPlan) {
  const { plan, subscription } = await getWorkspaceBilling(orgId);

  if (subscription?.status !== "active" || !subscription.dodoSubscriptionId) {
    throw new InvalidInputError("This workspace has no active subscription to change. Upgrade from Free first.");
  }
  if (plan === newPlan) {
    throw new InvalidInputError(`This workspace is already on the ${newPlan} plan.`);
  }

  await dodo.subscriptions.changePlan(subscription.dodoSubscriptionId, {
    product_id: productIdForPlan(newPlan),
    quantity: 1,
    effective_at: "next_billing_date",
    // The new plan's full price, charged at the next billing date in place of the renewal.
    proration_billing_mode: "full_immediately",
    // If that charge fails, stay on the current plan.
    on_payment_failure: "prevent_change",
  });
}

/** A link to Dodo's customer portal, where admins update their card, download invoices and cancel. */
export async function createBillingPortal(orgId: string, returnUrl: string) {
  const { subscription } = await getWorkspaceBilling(orgId);

  if (!subscription?.dodoCustomerId) {
    throw new InvalidInputError("This workspace has no billing account yet. Upgrade to a paid plan first.");
  }

  const portal = await dodo.customers.customerPortal.create(subscription.dodoCustomerId, {
    send_email: false,
    return_url: returnUrl,
  });
  return portal.link;
}
