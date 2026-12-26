import { INCLUDED_EVERYWHERE } from "@/lib/pricing";

/** Every feature, in a hairline grid: the 1px gaps show the border color behind the cells. */
export function IncludedFeatures() {
  return (
    <div className="grid gap-px overflow-hidden rounded-[22px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
      {INCLUDED_EVERYWHERE.map(({ icon: Icon, title, body }) => (
        // Icon beside the text on phones, above it from `sm` up.
        <div key={title} className="flex gap-4 bg-panel p-5 transition-colors hover:bg-[#101115] sm:block sm:p-6">
          <span className="icon-tile h-9 w-9">
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-[14.5px] font-semibold text-fg-strong sm:mt-4">{title}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
