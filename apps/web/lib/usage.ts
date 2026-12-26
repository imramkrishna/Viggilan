import type { UsageCount } from "./api";

/** Nothing of this limit is left. */
export function isUsedUp({ used, limit }: UsageCount) {
  return used >= limit;
}

/** The day a usage count resets, e.g. "1 January". */
export function formatResetDate(resetsAt: string) {
  return new Date(resetsAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}
