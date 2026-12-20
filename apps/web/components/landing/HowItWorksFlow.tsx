import type { ReactNode } from "react";
import {
  Activity,
  BookOpen,
  BrainCircuit,
  ChevronDown,
  ChevronRight,
  Cloud,
  Database,
  GaugeCircle,
  GitBranch,
  ListChecks,
  MessageSquare,
  Quote,
  Repeat,
  ScrollText,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

interface FlowItem {
  icon: LucideIcon;
  title: string;
  body: string;
}

interface Stage {
  step: string;
  title: string;
  caption: string;
  items: FlowItem[];
}

const STAGES: Stage[] = [
  {
    step: "01",
    title: "Trigger",
    caption: "Two ways in",
    items: [
      {
        icon: MessageSquare,
        title: "You ask",
        body: "Describe the failure in chat, optionally naming the service.",
      },
      {
        icon: Activity,
        title: "Viggilan notices",
        body: "Log monitoring scans error lines every minute and opens an incident on its own.",
      },
    ],
  },
  {
    step: "02",
    title: "Guardrails",
    caption: "Before any AI runs",
    items: [
      {
        icon: GaugeCircle,
        title: "Plan check",
        body: "Monthly investigations and per-incident runs are verified first, so a refused request leaves nothing behind.",
      },
      {
        icon: ShieldCheck,
        title: "Workspace isolation",
        body: "Every query runs under row-level security scoped to your workspace.",
      },
    ],
  },
  {
    step: "03",
    title: "Gather evidence",
    caption: "Read-only tools",
    items: [
      {
        icon: GitBranch,
        title: "GitHub deploys",
        body: "Recent commits and code diffs show what shipped before it broke.",
      },
      {
        icon: ScrollText,
        title: "Live logs",
        body: "Cloud Logging entries for the failure window, with secrets redacted.",
      },
      {
        icon: BookOpen,
        title: "Your runbooks",
        body: "Hybrid vector and keyword search over your PDFs and repo docs.",
      },
    ],
  },
  {
    step: "04",
    title: "Reason",
    caption: "Evidence in, causes out",
    items: [
      {
        icon: BrainCircuit,
        title: "Form hypotheses",
        body: "A stronger model weighs the evidence and scores each root cause by confidence.",
      },
    ],
  },
  {
    step: "05",
    title: "Deliver",
    caption: "Saved to the incident chat",
    items: [
      {
        icon: ListChecks,
        title: "Ranked causes and fixes",
        body: "Prioritized P0–P2 actions with the exact command or patch.",
      },
      {
        icon: Quote,
        title: "Cited sources",
        body: "Every claim links to the deploy, log line or runbook behind it.",
      },
    ],
  },
];

function Arrow() {
  return (
    <div className="flex items-center justify-center text-faint" aria-hidden="true">
      <ChevronDown className="h-5 w-5 lg:hidden" />
      <ChevronRight className="hidden h-5 w-5 lg:block" />
    </div>
  );
}

function StageCard({ stage }: { stage: Stage }) {
  return (
    <li className="flex h-full flex-col rounded-2xl border border-line bg-white/[0.025] p-4">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11.5px] font-medium text-accent-fg">{stage.step}</span>
        <span className="text-[11.5px] text-subtle">{stage.caption}</span>
      </div>
      <h3 className="mt-1.5 text-[15.5px] font-semibold text-fg-strong">{stage.title}</h3>
      <ul className="mt-3.5 flex flex-1 flex-col gap-2.5">
        {stage.items.map(({ icon: Icon, title, body }) => (
          <li key={title} className="rounded-xl border border-line bg-field/70 p-3">
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 shrink-0 text-glow" aria-hidden="true" />
              <p className="text-[13.5px] font-medium text-fg-strong">{title}</p>
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{body}</p>
          </li>
        ))}
      </ul>
    </li>
  );
}

function Pill({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3 py-1.5 text-[12.5px] text-muted">
      <Icon className="h-3.5 w-3.5 text-fg" aria-hidden="true" />
      {children}
    </li>
  );
}

/** End-to-end diagram of how one failure becomes ranked, cited fixes. */
export function HowItWorksFlow() {
  return (
    <figure className="mt-14">
      <ol
        aria-label="How Viggilan investigates a failure"
        className="grid items-stretch gap-2 lg:grid-cols-[1fr_auto_1fr_auto_1.15fr_auto_1fr_auto_1fr]"
      >
        {STAGES.flatMap((stage, i) => {
          const nodes = [<StageCard key={stage.step} stage={stage} />];
          if (i < STAGES.length - 1) nodes.push(<Arrow key={`arrow-${stage.step}`} />);
          return nodes;
        })}
      </ol>

      {/* Follow-up loop */}
      <div className="mt-4 flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong bg-white/[0.02] p-4 sm:flex-row sm:items-center">
        <span className="icon-tile">
          <Repeat className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <p className="text-[13.5px] leading-relaxed text-muted">
          <span className="font-medium text-fg-strong">Keep the conversation going.</span> Ask follow-up
          questions in the same incident chat. They re-run steps 03–05 with full context, and an incident
          counts as one investigation however many follow-ups it has (up to 10 runs).
        </p>
      </div>

      {/* Platform layer */}
      <figcaption className="mt-8 flex flex-col items-center gap-3">
        <p className="text-[12.5px] font-medium tracking-wide text-subtle uppercase">
          Powered by a split, production-ready platform
        </p>
        <ul className="flex flex-wrap justify-center gap-2">
          <Pill icon={Cloud}>Web and API on Google Cloud Run</Pill>
          <Pill icon={Activity}>Always-on worker with BullMQ queues</Pill>
          <Pill icon={Database}>PostgreSQL with pgvector and row-level security</Pill>
        </ul>
      </figcaption>
    </figure>
  );
}
