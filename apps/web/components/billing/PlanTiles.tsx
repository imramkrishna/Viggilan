import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { CUSTOM_PLAN, PLAN_LIMITS, planById, type PricingPlan } from "@/lib/pricing";

interface PlanTileProps {
  plan: PricingPlan;
  current: boolean;
  /** The button or note at the bottom of the tile, if any. */
  children?: ReactNode;
}

/** One plan in the dashboard's plan picker: price, limits and what an admin can do about it. */
export function PlanTile({ plan, current, children }: PlanTileProps) {
  const tone = current
    ? "border-accent/45 bg-accent/[0.06] shadow-[0_0_0_3px_rgb(229_107_78/0.08)]"
    : "border-line bg-white/[0.015] hover:border-line-strong";

  return (
    <div className={`flex flex-col rounded-xl border p-4 transition-colors ${tone}`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[14px] font-semibold text-fg-strong">{plan.name}</h3>
        {current ? (
          <Badge tone="accent">Current</Badge>
        ) : (
          plan.featured && <Badge>Popular</Badge>
        )}
      </div>

      <p className="mt-2 flex items-baseline gap-1">
        <span className="text-[26px] leading-none font-semibold tracking-[-0.035em] text-fg-strong tabular-nums">
          ${plan.priceUsd}
        </span>
        <span className="text-[12.5px] text-subtle">{plan.priceUsd === 0 ? "forever" : "/ month"}</span>
      </p>

      <dl className="mt-4 space-y-1.5">
        {PLAN_LIMITS.map((limit) => (
          <div key={limit.key} className="flex items-baseline justify-between gap-3 text-[12.5px]">
            <dt className="text-muted">{limit.label}</dt>
            <dd className="font-mono text-fg tabular-nums">{plan[limit.key].toLocaleString("en-US")}</dd>
          </div>
        ))}
      </dl>

      {children && <div className="mt-auto pt-4">{children}</div>}
    </div>
  );
}

/** Beyond Team: no checkout, just a way to reach us. */
export function CustomPlanTile() {
  const team = planById("team");
  return (
    <div className="flex flex-col rounded-xl border border-dashed border-line-strong bg-white/[0.01] p-4">
      <h3 className="text-[14px] font-semibold text-fg-strong">{CUSTOM_PLAN.name}</h3>
      <p className="mt-2 text-[26px] leading-none font-semibold tracking-[-0.035em] text-fg-strong">
        Let&apos;s talk
      </p>
      <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
        More than {team.monitoredServices} monitored services or {team.investigationsPerMonth} investigations a
        month? We&apos;ll size limits and billing to fit.
      </p>
      <div className="mt-auto pt-4">
        <a
          href={CUSTOM_PLAN.contactHref}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-outline btn-sm w-full"
        >
          Contact us
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </div>
  );
}
