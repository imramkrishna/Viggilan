import { Check, Minus } from "lucide-react";
import {
  CUSTOM_PLAN,
  MAX_RUNS_PER_INCIDENT,
  PLAN_LIMITS,
  PRICING_PLANS,
  REFUND_WINDOW_DAYS,
} from "@/lib/pricing";

/** A cell is text, or true / false for a check or a dash. */
type Cell = string | boolean;

interface Row {
  label: string;
  hint?: string;
  /** One per column: Free, Pro, Team, then Custom. */
  cells: Cell[];
}

const COLUMNS = [...PRICING_PLANS.map((plan) => plan.name), CUSTOM_PLAN.name];
const FEATURED_COLUMN = PRICING_PLANS.findIndex((plan) => plan.featured);

const GROUPS: { title: string; rows: Row[]; mono?: boolean }[] = [
  {
    title: "Usage limits",
    mono: true,
    rows: [
      ...PLAN_LIMITS.map((limit) => ({
        label: limit.label,
        hint: limit.hint,
        cells: [...PRICING_PLANS.map((plan) => plan[limit.key].toLocaleString("en-US")), "Custom"],
      })),
      {
        label: "AI runs per incident",
        hint: "The first evaluation plus follow-up questions.",
        cells: Array(COLUMNS.length).fill(String(MAX_RUNS_PER_INCIDENT)),
      },
    ],
  },
  {
    title: "Features",
    rows: [
      {
        label: "Every feature",
        hint: "Investigations, monitoring, runbook search and every integration.",
        cells: [true, true, true, true],
      },
      { label: "Unlimited members", hint: "Priced per workspace, never per seat.", cells: [true, true, true, true] },
    ],
  },
  {
    title: "Billing",
    rows: [
      { label: "Billing", cells: ["No card needed", "Monthly", "Monthly", "Per agreement"] },
      {
        label: "Cancel anytime",
        hint: "You keep the plan's limits until the paid period ends.",
        cells: [false, true, true, "Per agreement"],
      },
      {
        label: "Refund on first payment",
        cells: [false, `${REFUND_WINDOW_DAYS} days`, `${REFUND_WINDOW_DAYS} days`, "Per agreement"],
      },
    ],
  },
];

function priceLabel(column: number) {
  const plan = PRICING_PLANS[column];
  if (!plan) return "Let’s talk";
  return plan.priceUsd === 0 ? "$0" : `$${plan.priceUsd} / mo`;
}

function cellClass(column: number) {
  return `px-5 py-4 ${column === FEATURED_COLUMN ? "bg-accent/[0.045]" : ""}`;
}

/** Checks and dashes for yes / no; numbers in mono so they line up. */
function CellValue({ value, mono }: { value: Cell; mono?: boolean }) {
  if (value === true) return <Check className="h-4 w-4 text-emerald-400" aria-label="Included" />;
  if (value === false) return <Minus className="h-4 w-4 text-faint" aria-label="Not applicable" />;
  return (
    <span className={mono ? "font-mono text-[13.5px] text-fg-strong tabular-nums" : "text-[13.5px] text-fg"}>
      {value}
    </span>
  );
}

/** Every plan side by side. The first column stays put while the table scrolls on small screens. */
export function PlanComparison() {
  return (
    <div className="dash-scroll overflow-x-auto rounded-[22px] border border-line bg-panel">
      <table className="w-full min-w-[780px] table-fixed border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="sticky left-0 z-10 w-[32%] bg-panel px-6 py-5">
              <span className="sr-only">Plan detail</span>
            </th>
            {COLUMNS.map((name, column) => (
              <th key={name} scope="col" className={`${cellClass(column)} py-5 align-bottom`}>
                <span
                  className={`block text-[15px] font-semibold ${column === FEATURED_COLUMN ? "text-accent-fg" : "text-fg-strong"}`}
                >
                  {name}
                </span>
                <span className="mt-1 block font-mono text-[12.5px] font-normal text-subtle">{priceLabel(column)}</span>
              </th>
            ))}
          </tr>
        </thead>
        {GROUPS.map((group) => (
          <tbody key={group.title}>
            <tr>
              <th
                scope="colgroup"
                colSpan={COLUMNS.length + 1}
                className="bg-white/[0.025] px-6 pt-5 pb-2.5 font-mono text-[11px] font-medium tracking-[0.08em] text-subtle uppercase"
              >
                <span className="sticky left-6">{group.title}</span>
              </th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.label} className="border-t border-white/[0.05]">
                <th scope="row" className="sticky left-0 z-10 bg-panel px-6 py-4 font-normal">
                  <span className="block font-medium text-fg">{row.label}</span>
                  {row.hint && <span className="mt-0.5 block text-[12.5px] leading-snug text-subtle">{row.hint}</span>}
                </th>
                {row.cells.map((value, column) => (
                  <td key={column} className={cellClass(column)}>
                    <CellValue value={value} mono={group.mono} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
