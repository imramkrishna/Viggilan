import Link from "next/link";
import { ArrowRight, Building2, Check } from "lucide-react";
import {
  CUSTOM_PLAN,
  MAX_RUNS_PER_INCIDENT,
  PLAN_LIMITS,
  PRICING_PLANS,
  type PricingPlan,
} from "@/lib/pricing";

/** The three self-serve plans, then the Custom band. Used on the home page and /pricing. */
export function PricingCards() {
  return (
    <div>
      <div className="mx-auto grid max-w-[460px] items-stretch gap-5 lg:max-w-none lg:grid-cols-3">
        {PRICING_PLANS.map((plan) => (
          <PlanCard key={plan.id} plan={plan} />
        ))}
      </div>
      <CustomPlanBand />
    </div>
  );
}

function PlanCard({ plan }: { plan: PricingPlan }) {
  const free = plan.priceUsd === 0;
  // A 1px gradient frame around an opaque card: warm for the featured plan, neutral otherwise.
  const frame = plan.featured
    ? "bg-gradient-to-b from-accent/80 via-accent/25 to-white/[0.06] shadow-[0_40px_100px_-50px_rgba(229,107,78,0.75)]"
    : "bg-gradient-to-b from-white/[0.13] to-white/[0.04] hover:from-white/[0.22]";

  return (
    <article className={`relative flex rounded-[22px] p-px transition-colors duration-300 ${frame}`}>
      <div className="relative flex w-full flex-col overflow-hidden rounded-[21px] bg-panel p-7">
        {plan.featured && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(90%_100%_at_50%_0%,rgb(229_107_78/0.17),transparent_70%)]"
          />
        )}

        <div className="relative flex flex-1 flex-col">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[16px] font-semibold text-fg-strong">{plan.name}</h3>
            {plan.featured && (
              <span className="rounded-full border border-accent/40 bg-accent/15 px-2.5 py-0.5 text-[11.5px] font-medium text-accent-fg">
                Most popular
              </span>
            )}
          </div>
          <p className="mt-2 min-h-[44px] text-[14px] leading-relaxed text-muted">{plan.blurb}</p>

          <p className="mt-6 flex items-end gap-1.5">
            <span className="text-[52px] leading-[0.9] font-semibold tracking-[-0.045em] text-fg-strong tabular-nums">
              ${plan.priceUsd}
            </span>
            <span className="pb-1 text-[14px] text-subtle">{free ? "forever" : "/ month"}</span>
          </p>
          <p className="mt-2.5 text-[12.5px] text-subtle">
            {free ? "No credit card required" : "Per workspace · billed monthly"}
          </p>

          <Link
            href="/signup"
            className={`btn btn-lg mt-6 w-full ${plan.featured ? "btn-accent" : "btn-outline"}`}
          >
            {plan.cta}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <h4 className="mt-8 font-mono text-[11px] tracking-[0.08em] text-subtle uppercase">Plan limits</h4>
          <dl className="mt-2 mb-5 divide-y divide-white/[0.05]">
            {PLAN_LIMITS.map((limit) => (
              <LimitRow key={limit.key} label={limit.label} value={plan[limit.key]} />
            ))}
            <LimitRow label="AI runs per incident" value={MAX_RUNS_PER_INCIDENT} />
          </dl>

          <p className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-5 text-[13.5px] text-fg">
            <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            Every feature included
            <Link
              href="/pricing#included"
              className="text-subtle underline decoration-line-strong underline-offset-4 transition-colors hover:text-fg-strong"
            >
              See all
            </Link>
          </p>
        </div>
      </div>
    </article>
  );
}

function LimitRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-[13.5px] text-muted">{label}</dt>
      <dd className="font-mono text-[13.5px] font-medium text-fg-strong tabular-nums">
        {value.toLocaleString("en-US")}
      </dd>
    </div>
  );
}

/** For workspaces that outgrow Team: what Custom adds, and a way to reach us. */
function CustomPlanBand() {
  return (
    <article className="relative mt-5 overflow-hidden rounded-[22px] border border-line bg-panel p-7 sm:p-9">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-[-8%] h-80 w-[560px] rounded-full bg-[radial-gradient(closest-side,rgb(255_179_71/0.11),transparent)]"
      />

      <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] lg:items-center lg:gap-12">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="icon-tile h-8 w-8">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="text-[16px] font-semibold text-fg-strong">{CUSTOM_PLAN.name}</h3>
          </div>
          <p className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-balance text-fg-strong">
            {CUSTOM_PLAN.title}
          </p>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">{CUSTOM_PLAN.blurb}</p>
        </div>

        <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {CUSTOM_PLAN.includes.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-[14px] leading-snug text-fg">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>

        <div className="flex flex-col items-start border-t border-line pt-7 lg:items-end lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12 lg:text-right">
          <p className="text-[30px] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap text-fg-strong">
            Let&apos;s talk
          </p>
          <p className="mt-2.5 text-[12.5px] text-subtle">Priced to your usage</p>
          <Link href={CUSTOM_PLAN.contactHref} className="btn btn-primary btn-lg mt-6 w-full sm:w-auto">
            Contact us
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
