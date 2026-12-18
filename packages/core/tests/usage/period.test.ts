import { describe, expect, it } from "vitest";
import { currentPeriod, monthName } from "../../src/usage/period";

describe("currentPeriod", () => {
  it("is the calendar month in UTC that contains the date", () => {
    expect(currentPeriod(new Date("2026-12-17T09:30:00Z"))).toEqual({
      start: new Date("2026-12-01T00:00:00Z"),
      end: new Date("2027-01-01T00:00:00Z"),
    });
  });

  it("starts the next period, and so a new count, at 00:00 UTC on the 1st", () => {
    const lastMoment = currentPeriod(new Date("2026-12-31T23:59:59.999Z"));
    const firstMoment = currentPeriod(new Date("2027-01-01T00:00:00.000Z"));
    expect(lastMoment.start).toEqual(new Date("2026-12-01T00:00:00Z"));
    expect(firstMoment.start).toEqual(new Date("2027-01-01T00:00:00Z"));
    expect(firstMoment.end).toEqual(new Date("2027-02-01T00:00:00Z"));
  });

  it("goes by UTC, not the server's time zone", () => {
    // 03:00 on 1 January in India is still 31 December in UTC.
    expect(currentPeriod(new Date("2027-01-01T03:00:00+05:30")).start).toEqual(
      new Date("2026-12-01T00:00:00Z")
    );
  });
});

describe("monthName", () => {
  it("names the month in UTC", () => {
    expect(monthName(new Date("2027-01-01T00:00:00Z"))).toBe("January");
    expect(monthName(new Date("2026-12-31T23:59:59Z"))).toBe("December");
  });
});
