import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, CreditCard, RotateCcw, Undo2, type LucideIcon } from "lucide-react";
import { AuroraBackground } from "@/components/AuroraBackground";
import { FaqList } from "@/components/FaqList";
import { IncludedFeatures } from "@/components/pricing/IncludedFeatures";
import { PlanComparison } from "@/components/pricing/PlanComparison";
import { PricingCards } from "@/components/pricing/PricingCards";
import { SiteFooter } from "@/components/SiteFooter";
import {
  planById,
  PRICING_FAQ,
  REFUND_MAX_INVESTIGATIONS,
  REFUND_WINDOW_DAYS,
} from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing — Viggilan",
  description: `Simple, transparent pricing for Viggilan. Free, Pro at $${planById("pro").priceUsd}/month, Team at $${planById("team").priceUsd}/month, and Custom plans for larger platforms. Every plan includes every feature; plans differ only in limits.`,
};

const PROMISES = ["Free plan, no card needed", "Cancel anytime", `${REFUND_WINDOW_DAYS}-day refund`];

const BILLING_TERMS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: CreditCard,
    title: "Billed monthly in USD",
    body: "Paid plans renew every month on your billing date. Applicable taxes may be added at checkout.",
  },
  {
    icon: RotateCcw,
    title: "Change or cancel anytime",
    body: "Switch plans or cancel from your workspace settings. You keep your plan’s limits until the end of the paid period.",
  },
  {
    icon: Undo2,
    title: `${REFUND_WINDOW_DAYS}-day refund`,
    body: `Not a fit? Get a full refund within ${REFUND_WINDOW_DAYS} days of your first payment if you used fewer than ${REFUND_MAX_INVESTIGATIONS} investigations.`,
  },
];

function SectionHeading({ id, eyebrow, title, body }: { id: string; eyebrow: string; title: string; body: string }) {
  return (
    <div className="mx-auto max-w-[620px] text-center">
      <p className="text-[13px] font-medium text-accent-fg">{eyebrow}</p>
      <h2
        id={id}
        className="mt-2 text-[28px] font-semibold tracking-[-0.025em] text-balance text-fg-strong sm:text-[34px]"
      >
        {title}
      </h2>
      <p className="mt-3 text-[15.5px] leading-relaxed text-muted">{body}</p>
    </div>
  );
}

export default function PricingPage() {
  return (
    <div className="relative min-h-dvh overflow-x-clip bg-ink">
      <AuroraBackground />
      <main className="relative mx-auto max-w-[1160px] px-4 pt-32 pb-24 sm:px-6 sm:pt-40">
        <header className="mx-auto max-w-[720px] text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.04] px-3 py-1 text-[12.5px] font-medium text-muted backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Pricing
          </span>
          <h1 className="mt-5 text-[38px] leading-[1.06] font-semibold tracking-[-0.035em] text-balance text-white sm:text-[56px]">
            Priced for your services, <span className="text-gradient-warm">not your headcount</span>
          </h1>
          <p className="mx-auto mt-5 max-w-[580px] text-[17px] leading-relaxed text-muted">
            Every plan includes every feature and unlimited members. You only choose how many services you
            monitor and how many investigations you run each month.
          </p>
          <ul className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13.5px] text-muted">
            {PROMISES.map((promise) => (
              <li key={promise} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                {promise}
              </li>
            ))}
          </ul>
        </header>

        <div className="mt-16">
          <PricingCards />
        </div>

        <section id="included" className="mt-32 scroll-mt-28" aria-labelledby="included-heading">
          <SectionHeading
            id="included-heading"
            eyebrow="Included on every plan"
            title="The whole product, from day one"
            body="Free runs the same investigation engine as Team. Plans only change how much of it you use."
          />
          <div className="mt-12">
            <IncludedFeatures />
          </div>
        </section>

        <section id="compare" className="mt-32 scroll-mt-28" aria-labelledby="compare-heading">
          <SectionHeading
            id="compare-heading"
            eyebrow="Compare plans"
            title="Every limit, side by side"
            body="No surprise charges. When a limit is reached, new investigations pause until the monthly reset or until you upgrade."
          />
          <div className="mt-12">
            <PlanComparison />
          </div>
        </section>

        <section className="mt-16 grid gap-4 md:grid-cols-3" aria-label="Billing terms">
          {BILLING_TERMS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-[18px] border border-line bg-white/[0.02] p-6">
              <Icon className="h-5 w-5 text-glow" aria-hidden="true" />
              <h3 className="mt-4 text-[15px] font-semibold text-fg-strong">{title}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </section>

        <section id="faq" className="mx-auto mt-32 max-w-[780px] scroll-mt-28" aria-labelledby="faq-heading">
          <SectionHeading
            id="faq-heading"
            eyebrow="FAQ"
            title="Pricing questions"
            body="Limits, billing, refunds and access, answered."
          />
          <div className="mt-10">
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

        <section className="relative mt-28 overflow-hidden rounded-3xl border border-line bg-surface px-6 py-14 text-center sm:px-12">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 -top-24 mx-auto h-56 max-w-[640px] rounded-full bg-[radial-gradient(closest-side,rgb(229_107_78/0.35),transparent)] blur-2xl"
          />
          <h2 className="relative text-[28px] font-semibold tracking-[-0.025em] text-balance text-fg-strong sm:text-[34px]">
            Start with Free, upgrade when you need to
          </h2>
          <p className="relative mx-auto mt-3 max-w-[480px] text-[15.5px] leading-relaxed text-muted">
            Create a workspace in a minute and run your first evaluation today. Your limits grow the moment
            you upgrade.
          </p>
          <Link href="/signup" className="btn btn-primary btn-lg relative mt-7">
            Create your workspace
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
