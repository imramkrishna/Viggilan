/** A usage period: from `start`, up to but not including `end`. */
export interface Period {
  start: Date;
  end: Date;
}

/**
 * The calendar month in UTC that contains `at`. This is the only place that decides
 * what a month is, so the payments spec can switch it to each customer's billing date.
 */
export function currentPeriod(at = new Date()): Period {
  const year = at.getUTCFullYear();
  const month = at.getUTCMonth();
  return {
    start: new Date(Date.UTC(year, month, 1)),
    end: new Date(Date.UTC(year, month + 1, 1)),
  };
}

/** A month's name in English, e.g. "December". */
export function monthName(date: Date): string {
  return date.toLocaleString("en-GB", { month: "long", timeZone: "UTC" });
}
