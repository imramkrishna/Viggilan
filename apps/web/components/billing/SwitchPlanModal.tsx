"use client";

import { ArrowLeftRight } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Notice } from "@/components/ui/Notice";
import { formatPlanPrice, PLAN_LIMITS, type PricingPlan } from "@/lib/pricing";

interface SwitchPlanModalProps {
  from: PricingPlan;
  to: PricingPlan;
  /** "on 26 January", or "at your next billing date" when the date isn't known. */
  when: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** Confirms a Pro ↔ Team switch, showing exactly which limits and price change, and when. */
export function SwitchPlanModal({ from, to, when, busy, error, onConfirm, onClose }: SwitchPlanModalProps) {
  return (
    <Modal
      title={`Switch to ${to.name}?`}
      description={`The change takes effect ${when}.`}
      icon={ArrowLeftRight}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-accent" disabled={busy} onClick={onConfirm}>
            {busy ? "Scheduling…" : `Switch to ${to.name}`}
          </button>
        </>
      }
    >
      <p className="text-[13.5px] leading-relaxed text-muted">
        You keep {from.name}&apos;s limits until then. {to.name}&apos;s price is charged {when}, in place of your{" "}
        {from.name} renewal. Nothing is charged today.
      </p>

      <dl className="mt-5 divide-y divide-line overflow-hidden rounded-xl border border-line">
        <ChangeRow label="Price" before={formatPlanPrice(from)} after={formatPlanPrice(to)} />
        {PLAN_LIMITS.map((limit) => (
          <ChangeRow
            key={limit.key}
            label={limit.label}
            before={from[limit.key].toLocaleString("en-US")}
            after={to[limit.key].toLocaleString("en-US")}
          />
        ))}
      </dl>

      {error && (
        <Notice tone="error" className="mt-4">
          {error}
        </Notice>
      )}
    </Modal>
  );
}

function ChangeRow({ label, before, after }: { label: string; before: string; after: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 bg-white/[0.015] px-4 py-2.5 text-[13px]">
      <dt className="text-muted">{label}</dt>
      <dd className="font-mono tabular-nums">
        <span className="text-subtle">{before}</span>
        <span className="px-2 text-faint" aria-hidden="true">
          →
        </span>
        <span className="sr-only"> to </span>
        <span className="font-medium text-fg-strong">{after}</span>
      </dd>
    </div>
  );
}
