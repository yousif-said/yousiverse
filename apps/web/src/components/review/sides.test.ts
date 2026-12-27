import { describe, expect, it } from "vitest";
import {
  approvingDoes,
  byTitle,
  QUEUE_RELATIONS,
  queueOrder,
  relationToTitle,
  type Side,
  sideLabel,
  youniverseOf,
} from "./sides";

const book: Side = {
  type: "book",
  providerId: "OL893461W",
  title: "Dune Messiah",
  releaseYear: 1969,
};
const film: Side = { type: "movie", providerId: "1170608", title: "Dune: Part Three" };

describe("queueOrder", () => {
  it("puts the source first when the stored title is the adaptation", () => {
    const suggestion = {
      kind: "adaptation_of",
      reversed: false,
      title: film,
      target: book,
    } as const;

    expect(queueOrder(suggestion)).toEqual([book, film]);
    expect(QUEUE_RELATIONS[suggestion.kind]).toBe("was adapted as");
  });

  it("puts the source first when the suggestion is about the other title", () => {
    const suggestion = {
      kind: "adaptation_of",
      reversed: true,
      title: book,
      target: film,
    } as const;

    expect(queueOrder(suggestion)).toEqual([book, film]);
  });

  it("puts the earlier title first for a sequel", () => {
    const first: Side = { type: "movie", providerId: "603", title: "The Matrix" };
    const second: Side = { type: "movie", providerId: "604", title: "The Matrix Reloaded" };

    expect(
      queueOrder({ kind: "sequel_of", reversed: false, title: second, target: first }),
    ).toEqual([first, second]);
    expect(QUEUE_RELATIONS.sequel_of).toBe("is followed by");
  });

  it("keeps the stored title first when the two only share a universe", () => {
    expect(
      queueOrder({ kind: "same_franchise", reversed: false, title: book, target: film }),
    ).toEqual([book, film]);
  });
});

describe("suggestions under one title", () => {
  it("are grouped in the order they came", () => {
    const [first, second, third] = [
      { title: film, id: 1 },
      { title: book, id: 2 },
      { title: film, id: 3 },
    ];

    expect(byTitle([first, second, third]).map(({ suggestions }) => suggestions)).toEqual([
      [first, third],
      [second],
    ]);
  });

  it("say what the other title is to it, whichever way round the link runs", () => {
    expect(relationToTitle({ kind: "adaptation_of", reversed: false })).toBe("What it is based on");
    expect(relationToTitle({ kind: "adaptation_of", reversed: true })).toBe("Based on it");
    expect(relationToTitle({ kind: "sequel_of", reversed: true })).toBe("Its sequel");
  });
});

describe("sideLabel", () => {
  it("names the medium, and the year when it is known", () => {
    expect(sideLabel(book)).toBe("Dune Messiah (book, 1969)");
    expect(sideLabel(film)).toBe("Dune: Part Three (movie)");
    expect(sideLabel({ type: "tv", providerId: "90228", title: "Dune: Prophecy" })).toBe(
      "Dune: Prophecy (TV show)",
    );
  });
});

describe("which Youniverse a suggestion is about", () => {
  const dune = { name: "Dune" };

  it("names the one a title is in, or the franchise Wikidata gives", () => {
    expect(youniverseOf({ franchise: "The Matrix", joins: [], adds: null })).toBe("The Matrix");
    expect(youniverseOf({ franchise: "Dune series", joins: [dune], adds: "Dune II" })).toBe("Dune");
    expect(youniverseOf({ franchise: null, joins: [], adds: null })).toBe("A new Youniverse");
  });

  it("says what approving it does", () => {
    expect(approvingDoes({ franchise: null, joins: [dune], adds: "Dune II" })).toBe(
      "Approving adds “Dune II” to it.",
    );
    expect(approvingDoes({ franchise: null, joins: [dune], adds: null })).toContain("already");
    expect(approvingDoes({ franchise: null, joins: [], adds: null })).toContain("starts");
    expect(
      approvingDoes({ franchise: null, joins: [dune, { name: "Foundation" }], adds: null }),
    ).toContain("into one");
  });
});
