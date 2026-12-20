import { ChevronDown } from "lucide-react";

/** Accessible, no-JS accordion built on <details>. */
export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/[0.02]">
      {items.map((item) => (
        <details key={item.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-[15px] font-medium text-fg-strong transition-colors hover:bg-white/[0.03] [&::-webkit-details-marker]:hidden">
            {item.q}
            <ChevronDown
              className="h-4 w-4 shrink-0 text-subtle transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <p className="px-5 pb-5 text-[14.5px] leading-relaxed text-muted">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
