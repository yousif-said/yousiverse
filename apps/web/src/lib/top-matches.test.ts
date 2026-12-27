import { describe, expect, it } from "vitest";
import { topMatches } from "./top-matches";

const scored = (...scores: number[]) => scores.map((score) => ({ score }));

describe("topMatches", () => {
  it("holds every title that matches about as well as the best", () => {
    expect(topMatches(scored(0.7, 0.95, 1, 0.98))).toEqual(scored(1, 0.98, 0.95));
  });

  it("holds one title when nothing else comes near it, or nothing is close", () => {
    expect(topMatches(scored(1, 0.9))).toEqual(scored(1));
    expect(topMatches(scored(0.4, 0.39))).toEqual(scored(0.4));
    expect(topMatches([])).toEqual([]);
  });

  it("holds five at most", () => {
    expect(topMatches(scored(1, 1, 1, 1, 1, 1))).toHaveLength(5);
  });
});
