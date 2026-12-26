import DodoPayments from "dodopayments";

export const dodo = new DodoPayments({
  // `?? ""` matters: given no key at all, the SDK throws as soon as this file loads, which would stop
  // the whole API from starting. Given "", only billing calls fail (Dodo answers 401); the rest keeps working.
  bearerToken: process.env.DODO_PAYMENTS_API_KEY ?? "",
  webhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY,
  // Anything but "live_mode" stays in test mode, so a typo never charges real cards.
  environment: process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode",
});

export type PaidPlan = "pro" | "team";

/** The Dodo product ID (pdt_...) a plan is sold as, copied from the Dodo dashboard. */
export function productIdForPlan(plan: PaidPlan) {
  const productId = plan === "pro" ? process.env.DODO_PRO_PRODUCT_ID : process.env.DODO_TEAM_PRODUCT_ID;
  if (!productId) throw new Error(`The Dodo product ID for the ${plan} plan is not set.`);
  return productId;
}

/** The plan a Dodo product unlocks. Throws on an unknown product instead of guessing. */
export function planForProductId(productId: string): PaidPlan {
  if (productId === process.env.DODO_PRO_PRODUCT_ID) return "pro";
  if (productId === process.env.DODO_TEAM_PRODUCT_ID) return "team";
  throw new Error(`Dodo product ${productId} is neither DODO_PRO_PRODUCT_ID nor DODO_TEAM_PRODUCT_ID.`);
}
