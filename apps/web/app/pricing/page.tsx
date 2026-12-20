import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { AuroraBackground } from "@/components/AuroraBackground";
import { FaqList } from "@/components/FaqList";
import { PricingCards } from "@/components/pricing/PricingCards";
import { SiteFooter } from "@/components/SiteFooter";
import {
  INCLUDED_EVERYWHERE,
  MAX_RUNS_PER_INCIDENT,
  PRICING_FAQ,
  PRICING_PLANS,
  REFUND_MAX_INVESTIGATIONS,
  REFUND_WINDOW_DAYS,
} from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing — Viggilan",
  description:
    "Simple, transparent pricing for Viggilan. Free, Pro at $29/month and Team at $99/month. Every plan includes every feature; plans differ only in limits.",
};

const COMPARISON_ROWS: { label: string; values: (plan: (typeof PRICING_PLANS)[number]) => string }[] = [
  { label: "Price", values: (p) => (p.priceUsd === 0 ? "$0" : `$${p.priceUsd} / month`) },
  { label: "Monitored services", values: (p) => String(p.monitoredServices) },
  { label: "Investigations per month", values: (p) => String(p.investigationsPerMonth) },
  { label: "AI runs per incident", values: () => String(MAX_RUNS_PER_INCIDENT) },
];

export default function PricingPage() {
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-ink">
      <AuroraBackground />
      <main className="relative mx-auto max-w-[1120px] px-4 pt-32 pb-24 sm:px-6 sm:pt-40">
        <header className="mx-auto max-w-[680px] text-center">
          <p className="text-[13px] font-medium text-accent-fg">Pricing</p>
          <h1 className="mt-2 text-[38px] leading-[1.1] font-semibold tracking-[-0.03em] text-balance text-white sm:text-[52px]">
            Simple pricing that scales with your services
          </h1>
          <p className="mt-4 text-[17px] leading-relaxed text-muted">
            Every plan includes every feature. You only choose how many services you monitor and how
            many investigations you run each month. Prices are in US dollars, billed monthly.
          </p>
        </header>

        <div className="mt-14">
          <PricingCards />
        </div>

        {/* Comparison */}
        <section className="mt-24" aria-labelledby="compare-heading">
          <h2 id="compare-heading" className="text-[24px] font-semibold tracking-[-0.02em] text-fg-strong">
            Compare plans
          </h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="bg-white/[0.03] text-[13px] text-subtle">
                <tr>
                  <th scope="col" className="px-5 py-3.5 font-medium">
                    <span className="sr-only">Feature</span>
                  </th>
                  {PRICING_PLANS.map((plan) => (
                    <th
                      key={plan.id}
                      scope="col"
                      className={`px-5 py-3.5 font-semibold ${plan.featured ? "text-accent-fg" : "text-fg-strong"}`}
                    >
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="px-5 py-3.5 font-medium text-muted">
                      {row.label}
                    </th>
                    {PRICING_PLANS.map((plan) => (
                      <td key={plan.id} className="px-5 py-3.5 font-mono text-[13.5px] text-fg-strong">
                        {row.values(plan)}
                      </td>
                    ))}
                  </tr>
                ))}
                {INCLUDED_EVERYWHERE.map((feature) => (
                  <tr key={feature}>
                    <th scope="row" className="px-5 py-3.5 font-normal text-muted">
                      {feature}
                    </th>
                    {PRICING_PLANS.map((plan) => (
                      <td key={plan.id} className="px-5 py-3.5">
                        <Check className="h-4 w-4 text-emerald-400" aria-label="Included" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[13px] text-subtle">
            There are no surprise charges. When a limit is reached, new investigations pause until the
            monthly reset or until you upgrade.
          </p>
        </section>

        {/* Billing terms */}
        <section className="mt-20 grid gap-4 md:grid-cols-3" aria-label="Billing terms">
          {[
            {
              title: "Billed monthly in USD",
              body: "Paid plans renew every month on your billing date. Applicable taxes may be added at checkout.",
            },
            {
              title: "Cancel anytime",
              body: "Cancel from your workspace settings. You keep your plan’s limits until the end of the paid period.",
            },
            {
              title: `${REFUND_WINDOW_DAYS}-day refund`,
              body: `Not a fit? Get a full refund within ${REFUND_WINDOW_DAYS} days of your first payment if you used fewer than ${REFUND_MAX_INVESTIGATIONS} investigations.`,
            },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-line bg-white/[0.02] p-5">
              <h3 className="text-[15px] font-semibold text-fg-strong">{item.title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{item.body}</p>
            </div>
          ))}
        </section>

        {/* FAQ */}
        <section className="mx-auto mt-24 max-w-[780px]" aria-labelledby="faq-heading">
          <h2
            id="faq-heading"
            className="text-center text-[28px] font-semibold tracking-[-0.025em] text-fg-strong"
          >
            Pricing questions
          </h2>
          <div className="mt-8">
            <FaqList items={PRICING_FAQ} />
          </div>
          <p className="mt-5 text-center text-[13.5px] text-subtle">
            By subscribing you agree to our{" "}
            <Link
              href="/terms"
              className="text-muted underline decoration-line-strong underline-offset-4 hover:text-fg-strong"
            >
              Terms & Conditions
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="text-muted underline decoration-line-strong underline-offset-4 hover:text-fg-strong"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="mt-20 rounded-3xl border border-line bg-surface px-6 py-12 text-center sm:px-12">
          <h2 className="text-[28px] font-semibold tracking-[-0.025em] text-fg-strong">
            Start with Free, upgrade when you need to
          </h2>
          <p className="mx-auto mt-2 max-w-[480px] text-[15px] text-muted">
            Create a workspace in a minute and run your first evaluation today.
          </p>
          <Link href="/signup" className="btn btn-primary btn-lg mt-6">
            Create your workspace
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
