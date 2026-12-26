"use client";

import { useEffect, useState } from "react";
import { Gauge } from "lucide-react";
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
import { formatResetDate, isUsedUp, PLAN_LABEL } from "@/lib/usage";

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
        <div className={`h-full rounded-full ${barColor(count)}`} style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-[12.5px] leading-relaxed text-subtle">{hint}</p>
    </div>
  );
}

/** Placeholder bars while usage loads, sized like the real ones. */
function UsageSkeleton() {
  return (
    <div role="status" aria-label="Loading usage" className="space-y-6">
      {[0, 1].map((row) => (
        <div key={row} aria-hidden="true" className="space-y-2.5">
          <span className="block h-3 w-2/5 rounded bg-white/[0.07] motion-safe:animate-pulse" />
          <span className="block h-1.5 w-full rounded-full bg-white/[0.05] motion-safe:animate-pulse" />
          <span className="block h-2.5 w-3/5 rounded bg-white/[0.04] motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}

interface PlanUsagePanelProps {
  isAdmin: boolean;
  /** Dodo just sent the browser back from checkout (`?billing=returning`). */
  returningFromCheckout: boolean;
}

/** The workspace's plan, one bar for each limit, and the billing buttons. No costs. */
export function PlanUsagePanel({ isAdmin, returningFromCheckout }: PlanUsagePanelProps) {
  const [usage, setUsage] = useState<PlanUsage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [switchScheduled, setSwitchScheduled] = useState<string | null>(null);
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
      window.location.href = await startCheckout(plan); // leave for Dodo's checkout page
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Couldn't start checkout.");
      setBusy(false);
    }
  }

  // A switch applies from the next billing date (as the pricing page promises), so there's nothing to wait for.
  async function switchPlan() {
    if (!usage) return;
    const newPlan = usage.plan === "pro" ? "team" : "pro";
    const periodEnd = usage.subscription?.currentPeriodEnd;
    const when = periodEnd ? `on ${formatResetDate(periodEnd)}` : "at your next billing date";
    const ok = window.confirm(
      `Switch to ${PLAN_LABEL[newPlan]} ${when}? You keep ${PLAN_LABEL[usage.plan]}'s limits until then.`
    );
    if (!ok) return;

    setBusy(true);
    setBillingError(null);
    try {
      await changePlan(newPlan);
      setSwitchScheduled(`Done: this workspace moves to ${PLAN_LABEL[newPlan]} ${when}.`);
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Couldn't switch plans.");
    }
    setBusy(false);
  }

  async function manageBilling() {
    setBusy(true);
    setBillingError(null);
    try {
      window.location.href = await openBillingPortal(); // leave for Dodo's customer portal
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Couldn't open billing.");
      setBusy(false);
    }
  }

  const subscription = usage?.subscription;
  // Cancelled at period end, or cancelled outright: either way the paid plan lasts until the period ends.
  const endsOn =
    (subscription?.cancelAtPeriodEnd || subscription?.status === "cancelled") && subscription.currentPeriodEnd;

  return (
    <Card
      title="Plan & usage"
      description="What this workspace's plan includes, and how much of it is used. Every member shares it."
      icon={Gauge}
      actions={
        usage && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {endsOn && usage.plan !== "free" && (
              <Badge tone="warning">Ends on {formatResetDate(endsOn)}</Badge>
            )}
            <Badge tone="accent">{PLAN_LABEL[usage.plan]} plan</Badge>
          </div>
        )
      }
    >
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : !usage ? (
        <UsageSkeleton />
      ) : (
        <div className="space-y-6">
          {confirming && (
            <Notice tone="info">Waiting for Dodo to confirm… This usually takes a few seconds.</Notice>
          )}
          {subscription?.status === "past_due" && (
            <Notice tone="warning">
              Your last renewal payment failed. Dodo is retrying it, and the plan stays active meanwhile. An admin
              can update the payment method under Manage billing to keep it.
            </Notice>
          )}
          {subscription?.status === "on_hold" && (
            <Notice tone="warning">
              Your renewal payment failed, so this workspace is back on the Free plan. An admin can update the
              payment method to restore the paid plan.
            </Notice>
          )}
          {switchScheduled && (
            <Notice tone="success" onDismiss={() => setSwitchScheduled(null)}>
              {switchScheduled}
            </Notice>
          )}
          <UsageBar
            label="Investigations this month"
            count={usage.investigations}
            hint={`One incident counts once, however many follow-up questions are asked about it. The count resets on ${formatResetDate(usage.resetsAt)} (UTC).`}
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

          {/* Hidden while waiting: the plan still reads Free, and a second checkout would mean a second subscription. */}
          {!confirming && (
            <div className="space-y-3 border-t border-white/[0.06] pt-5">
              {!isAdmin ? (
                <p className="text-[12.5px] leading-relaxed text-subtle">
                  Only workspace admins can change the plan or manage billing.
                </p>
              ) : subscription?.status === "on_hold" ? (
                // The subscription still exists, so the fix is paying it, not starting a second one.
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={manageBilling}>
                    Update payment method
                  </button>
                </div>
              ) : usage.plan === "free" ? (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={() => upgrade("pro")}>
                    Upgrade to Pro
                  </button>
                  <button type="button" className="btn btn-outline" disabled={busy} onClick={() => upgrade("team")}>
                    Upgrade to Team
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-outline" disabled={busy} onClick={switchPlan}>
                    Switch to {usage.plan === "pro" ? "Team" : "Pro"}
                  </button>
                  <button type="button" className="btn btn-ghost" disabled={busy} onClick={manageBilling}>
                    Manage billing & invoices
                  </button>
                </div>
              )}
              {billingError && <Notice tone="error">{billingError}</Notice>}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
