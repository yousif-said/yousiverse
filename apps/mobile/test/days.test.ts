import { describe, expect, it } from "vitest";
import { dayHeading, usToday } from "../src/lib/days";

describe("usToday", () => {
  it("is the US day, not the one in London", () => {
    expect(usToday(new Date("2026-03-02T03:30:00Z"))).toBe("2026-03-01");
    expect(usToday(new Date("2026-03-02T15:00:00Z"))).toBe("2026-03-02");
  });
});

describe("dayHeading", () => {
  it("names today, and spells out any other day", () => {
    expect(dayHeading("2026-03-02", "2026-03-02")).toBe("Today");
    expect(dayHeading("2026-03-03", "2026-03-02")).toBe("Tuesday, March 3");
  });
});
