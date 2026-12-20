import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { MAX_RUNS_PER_INCIDENT, PRICING_PLANS, type PricingPlan } from "@/lib/pricing";

function planFeatures(plan: PricingPlan): string[] {
  return [
    `${plan.monitoredServices} monitored ${plan.monitoredServices === 1 ? "service" : "services"}`,
    `${plan.investigationsPerMonth} investigations per month`,
    `Up to ${MAX_RUNS_PER_INCIDENT} AI runs per incident`,
    "Every feature included",
  ];
}

/** The three plan cards with USD prices. Used on the home page and /pricing. */
export function PricingCards() {
  return (
    <div className="grid items-stretch gap-5 md:grid-cols-3">
      {PRICING_PLANS.map((plan) => (
        <article
          key={plan.id}
          className={`relative flex flex-col rounded-2xl border p-7 ${
            plan.featured
              ? "border-accent/50 bg-gradient-to-b from-accent/[0.09] to-transparent shadow-[0_24px_60px_-30px_rgba(229,107,78,0.45)]"
              : "border-line bg-white/[0.02]"
          }`}
        >
          {plan.featured && (
            <span className="absolute -top-3 left-7 rounded-full bg-accent px-2.5 py-0.5 text-[11.5px] font-medium text-white">
              Most popular
            </span>
          )}

          <h3 className="text-[17px] font-semibold text-fg-strong">{plan.name}</h3>
          <p className="mt-1.5 min-h-[40px] text-[14px] leading-relaxed text-muted">{plan.blurb}</p>

          <p className="mt-6 flex items-baseline gap-1.5">
            <span className="text-[44px] leading-none font-semibold tracking-[-0.03em] text-fg-strong">
              ${plan.priceUsd}
            </span>
            <span className="text-[14px] text-subtle">
              {plan.priceUsd === 0 ? "free forever" : "USD / month"}
            </span>
          </p>
          <p className="mt-1.5 text-[12.5px] text-subtle">
            {plan.priceUsd === 0 ? "No credit card required" : "Billed monthly · cancel anytime"}
          </p>

          <Link
            href="/signup"
            className={`btn btn-lg mt-6 w-full ${plan.featured ? "btn-accent" : "btn-outline"}`}
          >
            {plan.cta}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <ul className="mt-7 space-y-3 border-t border-line pt-6">
            {planFeatures(plan).map((feature) => (
              <li key={feature} className="flex items-start gap-2.5 text-[14px] text-fg">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
