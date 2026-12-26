"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Gauge, Layers } from "lucide-react";
import { CustomPlanTile, PlanTile } from "@/components/billing/PlanTiles";
import { SwitchPlanModal } from "@/components/billing/SwitchPlanModal";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import {
  changePlan,
  getUsage,
  openBillingPortal,
  startCheckout,
  type PaidPlan,
  type PlanUsage,
  type UsageCount,
} from "@/lib/api";
import { formatPlanPrice, planById, PRICING_PLANS, type PricingPlan } from "@/lib/pricing";
import { formatResetDate, isUsedUp } from "@/lib/usage";

/**
 * Dodo's webhook moves the workspace to its paid plan a few seconds after checkout. This reloads
 * usage every 2 seconds, 8 times (about 16 seconds), until the plan is no longer Free.
 * Returns the new usage, or null if the plan never changed.
 */
async function waitForPaidPlan() {
  for (let attempt = 0; attempt < 8; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const usage = await getUsage().catch(() => null);
    if (usage && usage.plan !== "free") return usage;
  }
  return null;
}

/** When a Pro ↔ Team switch applies: "on 26 January", or "at your next billing date". */
function switchDate(usage: PlanUsage) {
  const periodEnd = usage.subscription?.currentPeriodEnd;
  return periodEnd ? `on ${formatResetDate(periodEnd)}` : "at your next billing date";
}

/** The date a paid plan stops, if it was cancelled (at period end, or outright). */
function paidPlanEndsOn(usage: PlanUsage) {
  const subscription = usage.subscription;
  if (usage.plan === "free" || !subscription?.currentPeriodEnd) return null;
  const cancelled = subscription.cancelAtPeriodEnd || subscription.status === "cancelled";
  return cancelled ? subscription.currentPeriodEnd : null;
}

/** The accent color while there's room, amber from 80%, red when nothing is left. */
function barColor(count: UsageCount) {
  if (isUsedUp(count)) return "bg-rose-400";
  if (count.used >= count.limit * 0.8) return "bg-amber-400";
  return "bg-accent";
}

interface UsageBarProps {
  label: string;
  count: UsageCount;
  hint: string;
}

function UsageBar({ label, count, hint }: UsageBarProps) {
  const percent = count.limit > 0 ? Math.min(100, Math.round((count.used / count.limit) * 100)) : 100;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-[13.5px] font-medium text-fg-strong">{label}</span>
        <span className="shrink-0 font-mono text-[12px] text-muted tabular-nums">
          {count.used} of {count.limit}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={count.limit}
        aria-valuenow={Math.min(count.used, count.limit)}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ease-out ${barColor(count)}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-subtle">{hint}</p>
    </div>
  );
}

/** Placeholder for the plan summary and bars while usage loads, sized like the real ones. */
function UsageSkeleton() {
  return (
    <div role="status" aria-label="Loading usage" className="space-y-6">
      <span aria-hidden="true" className="block h-[84px] rounded-xl bg-white/[0.04] motion-safe:animate-pulse" />
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {[0, 1].map((row) => (
          <div key={row} aria-hidden="true" className="space-y-2.5">
            <span className="block h-3 w-2/5 rounded bg-white/[0.07] motion-safe:animate-pulse" />
            <span className="block h-1.5 w-full rounded-full bg-white/[0.05] motion-safe:animate-pulse" />
            <span className="block h-2.5 w-3/5 rounded bg-white/[0.04] motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Each usage count, with the plan limit that sets it. */
const USAGE_LIMITS = [
  { usageKey: "investigations", limitKey: "investigationsPerMonth", label: "investigations this month" },
  { usageKey: "monitoredServices", limitKey: "monitoredServices", label: "monitored services" },
  { usageKey: "services", limitKey: "maxServices", label: "registered services" },
  { usageKey: "documents", limitKey: "maxDocuments", label: "uploaded runbooks" },
] as const;

const listFormat = new Intl.ListFormat("en", { type: "conjunction" });

/** Names the limits that are used up, and what the next plan raises them to. */
function LimitReachedHint({ usage }: { usage: PlanUsage }) {
  const full = USAGE_LIMITS.filter(({ usageKey }) => {
    const count = usage[usageKey];
    return count && isUsedUp(count);
  });
  if (full.length === 0) return null;

  const next = usage.plan === "free" ? planById("pro") : usage.plan === "pro" ? planById("team") : null;
  const newLimits = next && listFormat.format(full.map(({ limitKey }) => next[limitKey].toLocaleString("en-US")));
  return (
    <Notice tone="warning">
      You&apos;ve used all of your {listFormat.format(full.map(({ label }) => label))}.{" "}
      {next
        ? `${next.name} raises ${full.length === 1 ? "it" : "them"} to ${newLimits}.`
        : "A Custom plan can raise your limits beyond Team."}
    </Notice>
  );
}

/** The plan's status as a badge: what an admin should notice first. */
function StatusBadge({ usage }: { usage: PlanUsage }) {
  const status = usage.subscription?.status;
  const endsOn = paidPlanEndsOn(usage);
  if (status === "on_hold") return <Badge tone="danger">Payment failed</Badge>;
  if (endsOn) return <Badge tone="warning">Ends on {formatResetDate(endsOn)}</Badge>;
  if (status === "past_due") return <Badge tone="warning">Payment retrying</Badge>;
  if (usage.plan !== "free") return <Badge tone="success">Active</Badge>;
  return null;
}

/** The line under the plan name: its price and what happens next. */
function planStatusLine(usage: PlanUsage) {
  const price = formatPlanPrice(planById(usage.plan));
  if (usage.plan === "free") return "Free forever · no card on file";
  const endsOn = paidPlanEndsOn(usage);
  if (endsOn) return `${price} · moves to Free on ${formatResetDate(endsOn)}`;
  const periodEnd = usage.subscription?.currentPeriodEnd;
  return periodEnd ? `${price} · renews on ${formatResetDate(periodEnd)}` : price;
}

interface CurrentPlanProps {
  usage: PlanUsage;
  /** Billing buttons on the right, for admins. */
  children?: ReactNode;
}

function CurrentPlan({ usage, children }: CurrentPlanProps) {
  return (
    <div className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-xl border border-line bg-field/70 px-5 py-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -left-10 h-36 w-64 rounded-full bg-[radial-gradient(closest-side,rgb(229_107_78/0.16),transparent)]"
      />
      <div className="relative min-w-0">
        <p className="text-[12px] font-medium text-subtle">Current plan</p>
        <p className="mt-1 flex flex-wrap items-center gap-2">
          <span className="text-[20px] leading-tight font-semibold tracking-[-0.02em] text-fg-strong">
            {planById(usage.plan).name}
          </span>
          <StatusBadge usage={usage} />
        </p>
        <p className="mt-1 text-[13px] text-muted">{planStatusLine(usage)}</p>
      </div>
      {children && <div className="relative flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

interface PlanUsagePanelProps {
  isAdmin: boolean;
  /** Dodo just sent the browser back from checkout (`?billing=returning`). */
  returningFromCheckout: boolean;
}

/** The workspace's plan and usage, then every plan with what an admin can do about it. */
export function PlanUsagePanel({ isAdmin, returningFromCheckout }: PlanUsagePanelProps) {
  const [usage, setUsage] = useState<PlanUsage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [switchTarget, setSwitchTarget] = useState<PaidPlan | null>(null);
  const [scheduledPlan, setScheduledPlan] = useState<PaidPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(returningFromCheckout);

  useEffect(() => {
    getUsage()
      .then(setUsage)
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load usage."));
  }, []);

  // Back from Dodo's checkout. Landing here doesn't prove a payment: only Dodo's webhook
  // changes the plan, and it can arrive a few seconds after the redirect. So wait for it.
  useEffect(() => {
    if (!returningFromCheckout) return;
    waitForPaidPlan().then((updated) => {
      if (updated) setUsage(updated);
      else setBillingError("Dodo hasn't confirmed your payment yet. Refresh this page in a minute.");
      setConfirming(false);
    });
  }, [returningFromCheckout]);

  async function upgrade(plan: PaidPlan) {
    setBusy(true);
    setBillingError(null);
    try {
      window.location.assign(await startCheckout(plan)); // leave for Dodo's checkout page
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Couldn't start checkout.");
      setBusy(false);
    }
  }

  function openSwitch(plan: PaidPlan) {
    setBillingError(null);
    setSwitchTarget(plan);
  }

  // A switch applies from the next billing date (as the pricing page promises), so there's nothing to wait for.
  async function confirmSwitch() {
    if (!switchTarget) return;
    setBusy(true);
    setBillingError(null);
    try {
      await changePlan(switchTarget);
      setScheduledPlan(switchTarget);
      setSwitchTarget(null);
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Couldn't switch plans.");
    }
    setBusy(false);
  }

  async function manageBilling() {
    setBusy(true);
    setBillingError(null);
    try {
      window.location.assign(await openBillingPortal()); // leave for Dodo's customer portal
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Couldn't open billing.");
      setBusy(false);
    }
  }

  if (error) {
    return (
      <Card title="Plan & usage" icon={Gauge}>
        <Notice tone="error">{error}</Notice>
      </Card>
    );
  }

  const onHold = usage?.subscription?.status === "on_hold";
  // Hidden while waiting: the plan still reads Free, and a second checkout would mean a second subscription.
  const canChangePlan = Boolean(usage) && isAdmin && !confirming && !onHold;

  /** What a tile offers: upgrade from Free, switch between paid plans, or nothing. */
  function planAction(plan: PricingPlan) {
    const planId = plan.id;
    if (!usage || !canChangePlan || planId === usage.plan) return null;
    if (planId === "free") {
      return (
        <p className="text-[12px] leading-relaxed text-subtle">
          To move to Free, cancel under Manage billing.
        </p>
      );
    }
    if (usage.plan === "free") {
      return (
        <button
          type="button"
          className={`btn btn-sm w-full ${plan.featured ? "btn-accent" : "btn-outline"}`}
          disabled={busy}
          onClick={() => upgrade(planId)}
        >
          Upgrade to {plan.name}
        </button>
      );
    }
    if (scheduledPlan === planId) {
      return <p className="text-[12px] leading-relaxed text-emerald-300">Starts {switchDate(usage)}</p>;
    }
    return (
      <button type="button" className="btn btn-outline btn-sm w-full" disabled={busy} onClick={() => openSwitch(planId)}>
        Switch to {plan.name}
      </button>
    );
  }

  return (
    <div className="space-y-6">
      <Card
        title="Plan & usage"
        description="What this workspace's plan includes, and how much of it is used. Every member shares it."
        icon={Gauge}
      >
        {!usage ? (
          <UsageSkeleton />
        ) : (
          <div className="space-y-6">
            <CurrentPlan usage={usage}>
              {isAdmin && !confirming && onHold && (
                // The subscription still exists, so the fix is paying it, not starting a second one.
                <button type="button" className="btn btn-accent" disabled={busy} onClick={manageBilling}>
                  Update payment method
                </button>
              )}
              {isAdmin && !confirming && !onHold && usage.plan !== "free" && (
                <button type="button" className="btn btn-outline" disabled={busy} onClick={manageBilling}>
                  Manage billing & invoices
                </button>
              )}
            </CurrentPlan>

            {confirming && (
              <Notice tone="info">Waiting for Dodo to confirm… This usually takes a few seconds.</Notice>
            )}
            {usage.subscription?.status === "past_due" && (
              <Notice tone="warning">
                Your last renewal payment failed. Dodo is retrying it, and the plan stays active meanwhile. An admin
                can update the payment method under Manage billing to keep it.
              </Notice>
            )}
            {onHold && (
              <Notice tone="warning">
                Your renewal payment failed, so this workspace is back on the Free plan. An admin can update the
                payment method to restore the paid plan.
              </Notice>
            )}
            {scheduledPlan && (
              <Notice tone="success" onDismiss={() => setScheduledPlan(null)}>
                Done: this workspace moves to {planById(scheduledPlan).name} {switchDate(usage)}.
              </Notice>
            )}
            {billingError && !switchTarget && <Notice tone="error">{billingError}</Notice>}
            {!confirming && !onHold && <LimitReachedHint usage={usage} />}

            <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              <UsageBar
                label="Investigations this month"
                count={usage.investigations}
                hint={`One incident counts once, however many follow-up questions are asked about it. Resets on ${formatResetDate(usage.resetsAt)} (UTC).`}
              />
              <UsageBar
                label="Monitored services"
                count={usage.monitoredServices}
                hint="Services whose logs Viggilan watches to open incidents automatically."
              />
              {usage.services && (
                <UsageBar
                  label="Registered services"
                  count={usage.services}
                  hint="Total services in this workspace, including ones with monitoring turned off."
                />
              )}
              {usage.documents && (
                <UsageBar
                  label="Uploaded runbooks"
                  count={usage.documents}
                  hint="PDF runbooks uploaded to this workspace. Repo docs synced from GitHub don't count against this."
                />
              )}
            </div>
          </div>
        )}
      </Card>

      {usage && (
        <Card
          title="Plans"
          description="Every plan includes every feature and unlimited members. Plans differ only in limits."
          icon={Layers}
          actions={
            <Link href="/pricing#compare" target="_blank" className="btn btn-ghost btn-sm">
              Compare plans
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </Link>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PRICING_PLANS.map((plan) => (
              <PlanTile key={plan.id} plan={plan} current={plan.id === usage.plan}>
                {planAction(plan)}
              </PlanTile>
            ))}
            <CustomPlanTile />
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-subtle">
            {isAdmin
              ? "Upgrades start right after checkout. Switching between Pro and Team applies from your next billing date."
              : "Only workspace admins can change the plan or manage billing."}
          </p>
        </Card>
      )}

      {usage && switchTarget && (
        <SwitchPlanModal
          from={planById(usage.plan)}
          to={planById(switchTarget)}
          when={switchDate(usage)}
          busy={busy}
          error={billingError}
          onConfirm={confirmSwitch}
          onClose={() => setSwitchTarget(null)}
        />
      )}
    </div>
  );
}
