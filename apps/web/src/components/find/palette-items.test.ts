import { describe, expect, it } from "vitest";
import { missingNote, paletteItems, type TitlesFound, titlesTogether } from "./palette-items";

const art = { releaseYear: 2021, posterUrl: null, status: null } as const;
const found: TitlesFound = {
  results: [
    { type: "movie", providerId: "438631", title: "Dune", ...art },
    {
      type: "book",
      providerId: "OL893415W",
      title: "Dune",
      ...art,
      releaseYear: null,
      authors: ["Frank Herbert"],
      status: "want",
    },
  ],
  unavailable: [],
  creators: {
    people: [{ id: "137427", name: "Denis Villeneuve", knownFor: "Directing", titles: ["Dune"] }],
    authors: [{ name: "Frank Herbert", key: "OL79034A" }],
  },
};

describe("paletteItems", () => {
  it("lists titles, and no creators, when titles are searched", () => {
    expect(paletteItems("titles", found).map(({ href, sub }) => [href, sub])).toEqual([
      ["/movies/438631", "Movie · 2021"],
      ["/books/OL893415W", "Book · TBA · Frank Herbert · Want to read"],
    ]);
  });

  it("lists creators, and no titles, when creators are searched", () => {
    expect(paletteItems("creators", found).map(({ href, name }) => [href, name])).toEqual([
      ["/creators/person/137427", "Denis Villeneuve"],
      ["/creators/author/OL79034A", "Frank Herbert"],
    ]);
  });

  it("shows eight at most", () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      type: "movie" as const,
      providerId: String(index),
      title: `Film ${index}`,
      ...art,
    }));
    expect(paletteItems("movie", { results: many, unavailable: [] })).toHaveLength(8);
  });
});

describe("missingNote", () => {
  it("says which sources did not answer", () => {
    expect(missingNote(["movie", "tv", "book"])).toBe(
      "Movies, TV and Books couldn't be searched. Try again.",
    );
    expect(missingNote(["game"])).toBe("Games couldn't be searched. Try again.");
    expect(missingNote([])).toBeUndefined();
  });
});

describe("titlesTogether", () => {
  const found = (type: "movie" | "game" | "book", title: string, score: number) => ({
    type,
    providerId: title,
    title,
    ...art,
    status: null,
    score,
  });

  it("puts what each source found into one order, the best matches first", () => {
    const together = titlesTogether([
      {
        results: [found("movie", "Hades", 0.8), found("movie", "Hades Rising", 0.5)],
        unavailable: [],
        creators: {
          people: [{ id: "1", name: "Hades Smith", knownFor: null, titles: [] }],
          authors: [],
        },
      },
      { results: [found("game", "Hades", 0.95), found("game", "Hades II", 0.85)], unavailable: [] },
      {
        results: [],
        unavailable: ["book"],
        creators: { people: [], authors: [{ name: "H. Ades", key: null }] },
      },
    ]);

    expect(together.results.map((title) => `${title.type} ${title.title}`)).toEqual([
      "game Hades",
      "game Hades II",
      "movie Hades",
      "movie Hades Rising",
    ]);
    expect(together.unavailable).toEqual(["book"]);
    expect(together.creators).toEqual({
      people: [{ id: "1", name: "Hades Smith", knownFor: null, titles: [] }],
      authors: [{ name: "H. Ades", key: null }],
    });
  });

  it("is empty while no source has answered", () => {
    expect(titlesTogether([])).toEqual({
      results: [],
      unavailable: [],
      creators: { people: [], authors: [] },
    });
  });
});
