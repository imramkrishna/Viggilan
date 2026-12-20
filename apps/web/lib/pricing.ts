export type PlanId = "free" | "pro" | "team";

export interface PricingPlan {
  id: PlanId;
  name: string;
  /** Monthly price in USD. */
  priceUsd: number;
  blurb: string;
  featured?: boolean;
  cta: string;
  monitoredServices: number;
  investigationsPerMonth: number;
}

/**
 * The public price list. Limits mirror `PLANS` in packages/core/src/usage/plans.ts;
 * keep the two in step when either changes.
 */
export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    priceUsd: 0,
    blurb: "Try Viggilan on a single service. No card required.",
    cta: "Get started free",
    monitoredServices: 1,
    investigationsPerMonth: 10,
  },
  {
    id: "pro",
    name: "Pro",
    priceUsd: 29,
    blurb: "For teams running several production services.",
    featured: true,
    cta: "Get started with Pro",
    monitoredServices: 10,
    investigationsPerMonth: 100,
  },
  {
    id: "team",
    name: "Team",
    priceUsd: 99,
    blurb: "For larger platforms and busy on-call rotations.",
    cta: "Get started with Team",
    monitoredServices: 30,
    investigationsPerMonth: 500,
  },
];

export const MAX_RUNS_PER_INCIDENT = 10;

/** Included on every plan: plans differ only in limits. */
export const INCLUDED_EVERYWHERE = [
  "GitHub deploy and code-diff analysis",
  "Live log reading: Google Cloud, AWS Lambda, Vercel, Render, Cloudflare Workers and VPS",
  "Runbook search over uploaded PDFs and synced repo docs",
  "Automatic incident detection with log monitoring",
  "Ranked root causes with cited sources",
  "Prioritized P0–P2 fixes with runnable commands",
  "Secrets redacted before logs reach the AI model",
  "Workspace isolation with row-level security",
];

export const REFUND_WINDOW_DAYS = 7;
export const REFUND_MAX_INVESTIGATIONS = 3;

export const PRICING_FAQ: { q: string; a: string }[] = [
  {
    q: "What counts as an investigation?",
    a: `One incident is one investigation, however many follow-up questions you ask about it. Every incident allows up to ${MAX_RUNS_PER_INCIDENT} AI runs: the first evaluation plus follow-ups. Failed runs are not counted.`,
  },
  {
    q: "When do usage limits reset?",
    a: "Investigation counts reset at 00:00 UTC on the 1st of every calendar month. Monitored services are a live limit: turn monitoring off on one service to free a slot for another.",
  },
  {
    q: "What happens if I reach a limit?",
    a: "Viggilan stops starting new investigations or monitoring until the count resets or you upgrade. Follow-up questions on incidents that already counted still work, up to the per-incident run cap. Nothing is deleted.",
  },
  {
    q: "Can I change or cancel my plan?",
    a: "Yes. You can upgrade, downgrade or cancel at any time. Changes take effect at the next billing date, and you keep your plan's limits until then.",
  },
  {
    q: "Do you offer refunds?",
    a: `If you are not satisfied, ask for a full refund within ${REFUND_WINDOW_DAYS} days of your first payment, provided fewer than ${REFUND_MAX_INVESTIGATIONS} investigations were used on the paid plan. See our Terms & Conditions for details.`,
  },
  {
    q: "Which currency and payment methods do you accept?",
    a: "Prices are in US dollars, billed monthly. Payments are handled by our third-party payment provider, so we never see or store your card details. Taxes may be added at checkout where required.",
  },
  {
    q: "Does Viggilan change anything in my infrastructure?",
    a: "No. Access is read-only: Logs Viewer in Google Cloud and read access to your repositories. Suggested fixes are for you to review and run yourself.",
  },
];
