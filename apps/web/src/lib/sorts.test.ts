import { describe, expect, it } from "vitest";
import { byRating, sortChoices } from "./sorts";

const LABELS = { recent: "Recent", rating: "Your rating" };
const href = (sort: string) => `?sort=${sort}`;

describe("sortChoices", () => {
  it("offers both ways round for a rating, and only for a rating", () => {
    expect(sortChoices(LABELS, "recent", href)).toEqual({
      chosen: "recent",
      choices: [
        { value: "recent", label: "Recent", href: "?sort=recent" },
        { value: "rating", label: "Your rating", href: "?sort=rating" },
      ],
      orders: undefined,
    });
    expect(sortChoices(LABELS, "lowest", href)).toMatchObject({
      chosen: "rating",
      orders: [
        { label: "Highest first", href: "?sort=rating", current: false },
        { label: "Lowest first", href: "?sort=lowest", current: true },
      ],
    });
  });
});

describe("byRating", () => {
  it("leaves what has no rating last, whichever way round", () => {
    const sorted = (sort: "rating" | "lowest") =>
      [undefined, 20, 40].sort((a, b) => byRating(sort, a, b));

    // Array.sort always leaves undefined last, so the pairs are what shows it.
    expect(sorted("rating")).toEqual([40, 20, undefined]);
    expect(sorted("lowest")).toEqual([20, 40, undefined]);
    expect(byRating("lowest", undefined, 0)).toBeGreaterThan(0);
    expect(byRating("rating", 0, undefined)).toBeLessThan(0);
  });
});
