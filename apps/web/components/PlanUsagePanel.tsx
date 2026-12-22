"use client";

import { useEffect, useState } from "react";
import { Gauge } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { getUsage, type PlanUsage, type UsageCount } from "@/lib/api";
import { formatResetDate, isUsedUp, PLAN_LABEL } from "@/lib/usage";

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

/** The workspace's plan, one bar for each limit, and when the investigation count resets. No costs. */
export function PlanUsagePanel() {
  const [usage, setUsage] = useState<PlanUsage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getUsage()
      .then(setUsage)
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load usage."));
  }, []);

  return (
    <Card
      title="Plan & usage"
      description="What this workspace's plan includes, and how much of it is used. Every member shares it."
      icon={Gauge}
      actions={usage && <Badge tone="accent">{PLAN_LABEL[usage.plan]} plan</Badge>}
    >
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : !usage ? (
        <UsageSkeleton />
      ) : (
        <div className="space-y-6">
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
        </div>
      )}
    </Card>
  );
}
