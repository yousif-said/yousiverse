import { describe, expect, it } from "vitest";
import {
  groupScore,
  mediumLeanings,
  positionWeight,
  scoreSimilar,
  seedWeight,
} from "../src/recommendations/score";

const keyOf = (title: { id: string }) => title.id;
const rating = (seed: { rating: number }) => seed.rating;

describe("scoreSimilar", () => {
  it("counts a higher rating and a higher place on the list for more", () => {
    expect(seedWeight(40)).toBeCloseTo(2.5 * seedWeight(28));
    expect(positionWeight(0)).toBe(1);
    expect(positionWeight(3)).toBe(0.5);
  });

  it("adds up what several liked titles say, so agreement rises to the top", () => {
    const seeds = [
      { mediaId: "dune", rating: 40 },
      { mediaId: "arrival", rating: 32 },
    ];
    const scored = scoreSimilar(
      seeds,
      [
        { seedId: "dune", position: 0, title: { id: "foundation" } },
        { seedId: "dune", position: 1, title: { id: "interstellar" } },
        { seedId: "arrival", position: 0, title: { id: "interstellar" } },
        { seedId: "nobody", position: 0, title: { id: "ignored" } },
      ],
      rating,
      keyOf,
    );

    const interstellar = scored.get("interstellar");
    expect(interstellar?.vouches.map((vouch) => vouch.seed.mediaId)).toEqual(["dune", "arrival"]);
    expect(interstellar?.score).toBeCloseTo(1 / Math.sqrt(2) + 0.6);
    expect(interstellar?.score).toBeGreaterThan(scored.get("foundation")?.score ?? 0);
    expect(scored.has("ignored")).toBe(false);
  });

  it("counts a title rated under 5 against what is like it, without naming it as a reason", () => {
    expect(seedWeight(4)).toBeCloseTo(-0.8);
    const scored = scoreSimilar(
      [
        { mediaId: "dune", rating: 36 },
        { mediaId: "flop", rating: 4 },
      ],
      [
        { seedId: "dune", position: 0, title: { id: "foundation" } },
        { seedId: "flop", position: 0, title: { id: "foundation" } },
      ],
      rating,
      keyOf,
    );
    expect(scored.get("foundation")?.score).toBeCloseTo(0.8 - 0.8);
    expect(scored.get("foundation")?.vouches.map((vouch) => vouch.seed.mediaId)).toEqual(["dune"]);
  });
});

describe("groupScore", () => {
  it("prefers a title that suits everyone to one perfect for one of them", () => {
    expect(groupScore([0.6, 0.6], [1, 1])).toBeGreaterThan(groupScore([1, 0], [1, 1]));
  });

  it("rules out a title that is like what one of them disliked, however much the rest like it", () => {
    expect(groupScore([1, 1, -0.5], [1, 1, 1])).toBeLessThanOrEqual(0);
    expect(groupScore([1, -0.2], [1, 1])).toBeLessThan(groupScore([1, 0], [1, 1]));
  });

  it("holds back a medium one of them hardly keeps", () => {
    const leaning = mediumLeanings({ movie: 30, game: 0 });
    expect(leaning("movie")).toBe(1);
    expect(leaning("game")).toBeCloseTo(1 / 31);
    expect(groupScore([1, 1], [1, leaning("game")])).toBeLessThan(groupScore([0.5, 0.5], [1, 1]));
    // Someone who keeps nothing yet leans every way alike.
    expect(mediumLeanings({})("book")).toBe(1);
  });
});
