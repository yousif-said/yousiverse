import { describe, expect, it } from "vitest";
import { nudged, ratingAt } from "../src/lib/rating";

describe("ratingAt", () => {
  it("reads a touch along the track as quarter points from 0 to 40", () => {
    expect(ratingAt(0, 200)).toBe(0);
    expect(ratingAt(100, 200)).toBe(20);
    expect(ratingAt(200, 200)).toBe(40);
    expect(ratingAt(101, 200)).toBe(20);
  });

  it("stays in range when the finger leaves the track or the track is not measured yet", () => {
    expect(ratingAt(-30, 200)).toBe(0);
    expect(ratingAt(260, 200)).toBe(40);
    expect(ratingAt(50, 0)).toBe(0);
  });
});

describe("nudged", () => {
  it("moves by quarter points and stops at 0 and 10", () => {
    expect(nudged(28, 1)).toBe(29);
    expect(nudged(0, -1)).toBe(0);
    expect(nudged(39, 4)).toBe(40);
  });
});
