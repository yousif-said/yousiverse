import { describe, expect, it } from "vitest";
import { isMediaType, ratioOf, toneOf, yearOf } from "../src/lib/titles";

describe("ratioOf", () => {
  it("gives each medium its shape, and a book its own cover's within limits", () => {
    expect(ratioOf({ type: "movie" })).toBe(0.667);
    expect(ratioOf({ type: "tv" })).toBe(1.778);
    expect(ratioOf({ type: "book", posterAspect: 700 })).toBe(0.7);
    expect(ratioOf({ type: "book", posterAspect: 1200 })).toBe(0.8);
    expect(ratioOf({ type: "book", posterAspect: null })).toBe(0.66);
  });
});

describe("toneOf", () => {
  it("has no color for artwork that was never measured", () => {
    expect(toneOf({ artHue: null })).toBeNull();
    expect(toneOf({ artHue: 210, artSaturation: 50 })).toBe("hsl(210 35% 22%)");
  });
});

describe("isMediaType", () => {
  it("accepts only the four media", () => {
    expect(isMediaType("game")).toBe(true);
    expect(isMediaType("podcast")).toBe(false);
  });
});

describe("yearOf", () => {
  it("says TBA for a title without a date, but never for a book", () => {
    expect(yearOf({ type: "game", releaseYear: 2024 })).toBe("2024");
    expect(yearOf({ type: "game", releaseYear: null })).toBe("TBA");
    expect(yearOf({ type: "book", releaseYear: null })).toBeNull();
    expect(yearOf({ type: "movie" })).toBeNull();
  });
});
