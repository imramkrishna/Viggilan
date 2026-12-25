import { InvalidInputError } from "../errors";
import { dodo, productIdForPlan, type PaidPlan } from "./dodo";
import { getWorkspaceBilling } from "./queries";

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

  const customerId = subscription?.dodoCustomerId;
  const session = await dodo.checkoutSessions.create({
    product_cart: [{ product_id: productIdForPlan(params.plan), quantity: 1 }],
    // Reuse the workspace's Dodo customer if it has one. If not, ask Dodo for a new one: otherwise Dodo
    // matches customers by email, and one admin's two workspaces would end up sharing a customer.
    customer: customerId ? { customer_id: customerId } : { email: params.email, name: params.name },
    feature_flags: { always_create_new_customer: !customerId },
    // Dodo copies this onto the subscription, so its webhooks tell us which workspace paid.
    metadata: { orgId: params.orgId },
    // Must be a full URL: Dodo redirects the browser here from its own site.
    return_url: params.returnUrl,
  });

  if (!session.checkout_url) throw new Error("Dodo didn't return a checkout URL.");
  return session.checkout_url;
}

/**
 * Moves a paid workspace between Pro and Team on its current subscription. Dodo charges or
 * credits the difference now, then its `subscription.plan_changed` webhook updates the plan.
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
    proration_billing_mode: "prorated_immediately",
    // If the charge fails, stay on the current plan.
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
