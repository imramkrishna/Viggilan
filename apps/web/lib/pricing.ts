import {
  BookOpen,
  GitBranch,
  ListOrdered,
  LockKeyhole,
  Radar,
  ScrollText,
  ShieldCheck,
  SquareTerminal,
  type LucideIcon,
} from "lucide-react";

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
  maxServices: number;
  maxDocuments: number;
}

/**
 * The public price list. Limits mirror `PLANS` in packages/core/src/usage/plans.ts, and prices
 * mirror the Pro and Team products in the Dodo dashboard; keep all three in step.
 */
export const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    priceUsd: 0,
    blurb: "Try Viggilan on a single service. No card required.",
    cta: "Start for free",
    monitoredServices: 1,
    investigationsPerMonth: 10,
    maxServices: 3,
    maxDocuments: 5,
  },
  {
    id: "pro",
    name: "Pro",
    priceUsd: 19,
    blurb: "For teams running several production services.",
    featured: true,
    cta: "Get started with Pro",
    monitoredServices: 10,
    investigationsPerMonth: 100,
    maxServices: 20,
    maxDocuments: 50,
  },
  {
    id: "team",
    name: "Team",
    priceUsd: 59,
    blurb: "For larger platforms and busy on-call rotations.",
    cta: "Get started with Team",
    monitoredServices: 30,
    investigationsPerMonth: 500,
    maxServices: 60,
    maxDocuments: 200,
  },
];

export function planById(id: PlanId) {
  return PRICING_PLANS.find((plan) => plan.id === id)!;
}

/** "$19 / month", or "Free" for the free plan. */
export function formatPlanPrice(plan: PricingPlan) {
  return plan.priceUsd === 0 ? "Free" : `$${plan.priceUsd} / month`;
}

export const MAX_RUNS_PER_INCIDENT = 10;

type LimitKey = "monitoredServices" | "investigationsPerMonth" | "maxServices" | "maxDocuments";

/** The limits a plan sets, in the order the cards and the comparison table list them. */
export const PLAN_LIMITS: { key: LimitKey; label: string; hint: string }[] = [
  {
    key: "monitoredServices",
    label: "Monitored services",
    hint: "Services whose logs Viggilan watches to open incidents automatically.",
  },
  {
    key: "investigationsPerMonth",
    label: "Investigations / month",
    hint: "One incident counts once, however many follow-up questions you ask.",
  },
  {
    key: "maxServices",
    label: "Registered services",
    hint: "Every service in the workspace, monitored or not.",
  },
  {
    key: "maxDocuments",
    label: "Uploaded runbooks",
    hint: "PDF runbooks. Docs synced from GitHub repos don't count.",
  },
];

/** For workspaces that outgrow Team. Sold by conversation, not self-serve checkout. */
export const CUSTOM_PLAN = {
  name: "Custom",
  title: "Need more than Team?",
  blurb:
    "For platforms with dozens of services or a heavy on-call load. Tell us what you run, and we'll size the limits and billing to fit.",
  contactHref: "/contact#custom-plans",
  includes: [
    "More than 30 monitored services",
    "Investigation volume sized to your on-call load",
    "Higher service and runbook limits",
    "Guided setup for GitHub and your cloud",
    "Help with security and vendor reviews",
    "A direct line to the founder",
  ],
};

/** Included on every plan: plans differ only in limits. */
export const INCLUDED_EVERYWHERE: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: GitBranch,
    title: "Deploy and code-diff analysis",
    body: "Recent commits and diffs from GitHub, so every investigation starts from what changed.",
  },
  {
    icon: ScrollText,
    title: "Live log reading",
    body: "Google Cloud, AWS Lambda, Vercel, Render, Cloudflare Workers and VPS over SSH.",
  },
  {
    icon: BookOpen,
    title: "Runbook search",
    body: "Hybrid search over the PDFs you upload and the docs synced from your repos.",
  },
  {
    icon: Radar,
    title: "Automatic incident detection",
    body: "Watches your monitored services' logs and opens incidents on its own.",
  },
  {
    icon: ListOrdered,
    title: "Ranked root causes",
    body: "Hypotheses scored by confidence, each tied to the sources behind it.",
  },
  {
    icon: SquareTerminal,
    title: "P0–P2 fixes you can run",
    body: "Prioritized actions with the exact command or patch, ready to copy.",
  },
  {
    icon: ShieldCheck,
    title: "Secrets redacted",
    body: "Credentials are stripped from logs before anything reaches the AI model.",
  },
  {
    icon: LockKeyhole,
    title: "Workspace isolation",
    body: "Row-level security keeps every workspace's data separate.",
  },
];

export const REFUND_WINDOW_DAYS = 7;
export const REFUND_MAX_INVESTIGATIONS = 3;

export const PRICING_FAQ: { q: string; a: string }[] = [
  {
    q: "What counts as an investigation?",
    a: `One incident is one investigation, however many follow-up questions you ask about it. Every incident allows up to ${MAX_RUNS_PER_INCIDENT} AI runs: the first evaluation plus follow-ups. Failed runs are not counted.`,
  },
  {
    q: "Do you charge per seat?",
    a: "No. Plans are priced per workspace, and every member shares the workspace's plan, so adding teammates doesn't change the price.",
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
    q: "What if I need more than the Team plan?",
    a: "Choose Custom and tell us how many services you run and how many incidents you expect. We'll set up limits and billing to match.",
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
