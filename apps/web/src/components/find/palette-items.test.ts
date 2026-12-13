import { describe, expect, it } from "vitest";
import { type PaletteSources, paletteGroups, titlesTogether } from "./palette-items";

const TODAY = "2026-11-26";

const art = { releaseYear: 2021, posterUrl: null } as const;
const mine: PaletteSources = {
  lists: [{ id: "l1", name: "Desert planets", itemCount: 1 }],
  clubs: [{ id: "c1", name: "Dune readers", memberCount: 12 }],
  universes: [
    { id: "u1", name: "Dune", titles: [1, 2, 3] },
    { id: "u2", name: "The Witcher", titles: [1] },
  ],
};

/** Each group as its label and the names of its rows. */
const outline = (groups: ReturnType<typeof paletteGroups>) =>
  groups.map((group) => [group.label, group.items.map((item) => item.name)]);

describe("paletteGroups with nothing typed", () => {
  it("lists what is under way and the person's lists and clubs, and no places in the app", () => {
    const groups = paletteGroups(
      "",
      {
        ...mine,
        underWay: [
          {
            type: "tv",
            providerId: "95396",
            title: "Severance",
            ...art,
            progress: {
              kind: "episodes",
              watched: 16,
              total: 20,
              next: {
                seasonNumber: 2,
                episodeNumber: 7,
                name: "Chikhai Bardo",
                airDate: "2026-11-20",
                inSeason: 10,
                watchedInSeason: 6,
              },
            },
          },
          { type: "game", providerId: "1", title: "A Game", ...art, progress: null },
          ...["2", "3", "4"].map((providerId) => ({
            type: "movie" as const,
            providerId,
            title: `Film ${providerId}`,
            ...art,
            progress: null,
          })),
        ],
      },
      TODAY,
    );

    expect(outline(groups)).toEqual([
      // Only the four touched most recently.
      ["Pick up where you left off", ["Severance", "A Game", "Film 2", "Film 3"]],
      ["Your lists and clubs", ["Desert planets", "Dune readers"]],
    ]);
    expect(groups[0]?.items.slice(0, 2)).toEqual([
      {
        key: "title:tv:95396",
        href: "/tv/95396",
        lead: { kind: "title", title: expect.objectContaining({ title: "Severance" }) },
        name: "Severance",
        sub: "Season 2, episode 7 is next",
      },
      expect.objectContaining({ href: "/games/1", sub: "Game" }),
    ]);
    expect(groups[1]?.items.map((item) => [item.href, item.sub])).toEqual([
      ["/lists/l1", "List · 1 title"],
      ["/clubs/c1", "Club · 12 members"],
    ]);
  });
});

describe("paletteGroups with text typed", () => {
  it("groups what matches, and lists none of the ways to search elsewhere", () => {
    const groups = paletteGroups(
      "dune",
      {
        ...mine,
        people: [{ username: "dunefan", name: "Dana Dune", picture: null }],
        foundLists: [
          { id: "l1", name: "Desert planets, Dune first", owner: "ada", mine: true },
          { id: "l2", name: "Dune adaptations", owner: "grace", mine: false },
        ],
        foundClubs: [{ id: "c1", name: "Dune readers", memberCount: 12 }],
        titles: {
          unavailable: [],
          creators: {
            people: [
              {
                id: "137427",
                name: "Denis Villeneuve",
                knownFor: "Directing",
                photoUrl: "https://image.tmdb.org/t/p/w185/denis.jpg",
                titles: ["Dune", "Arrival", "Sicario"],
              },
              { id: "9", name: "Dune Extra", knownFor: "Costume & Make-Up", titles: [] },
            ],
            authors: [{ name: "Frank Herbert", key: "OL79034A" }],
          },
          results: [
            {
              type: "movie",
              providerId: "438631",
              title: "Dune",
              ...art,
              status: "finished",
            },
            {
              type: "book",
              providerId: "OL893415W",
              title: "Dune",
              releaseYear: 1965,
              posterUrl: null,
              authors: ["Frank Herbert", "Someone Else"],
              status: null,
            },
            { type: "tv", providerId: "90228", title: "Dune: Prophecy", ...art, status: null },
            {
              type: "game",
              providerId: "7",
              title: "Dune II",
              ...art,
              releaseYear: null,
              status: null,
            },
          ],
        },
      },
      TODAY,
    );

    expect(outline(groups)).toEqual([
      ["Titles", ["Dune", "Dune", "Dune: Prophecy", "Dune II"]],
      ["Creators", ["Denis Villeneuve", "Dune Extra", "Frank Herbert"]],
      ["Users", ["Dana Dune"]],
      ["Lists", ["Desert planets, Dune first", "Dune adaptations"]],
      ["Clubs", ["Dune readers"]],
      ["Youniverses", ["Dune"]],
    ]);
    const rows = (label: string) =>
      groups.find((group) => group.label === label)?.items.map((item) => [item.href, item.sub]);
    expect(rows("Creators")).toEqual([
      ["/creators/person/137427", "Director · Dune, Arrival"],
      // Every creator's row says what they do, even a trade the app has no word for.
      ["/creators/person/9", "Creator"],
      ["/creators/author/OL79034A", "Author"],
    ]);
    expect(groups[1]?.items[0]?.lead).toMatchObject({
      kind: "person",
      picture: "https://image.tmdb.org/t/p/w185/denis.jpg",
    });
    expect(rows("Users")).toEqual([["/u/dunefan", "@dunefan"]]);
    expect(rows("Lists")).toEqual([
      ["/lists/l1", "Your list"],
      ["/lists/l2", "List by @grace"],
    ]);
    expect(rows("Clubs")).toEqual([["/clubs/c1", "Club · 12 members"]]);
    expect(groups[0]?.items.map((item) => [item.href, item.sub])).toEqual([
      ["/movies/438631", "Movie · 2021 · Watched"],
      ["/books/OL893415W", "Book · 1965 · Frank Herbert"],
      ["/tv/90228", "Show · 2021"],
      ["/games/7", "Game · TBA"],
    ]);
    expect(rows("Youniverses")).toEqual([["/youniverses/u1", "Youniverse · 3 titles"]]);
  });

  it("matches youniverses whatever the capitals, and shows seven titles at most", () => {
    const results = Array.from({ length: 9 }, (_, index) => ({
      type: "movie" as const,
      providerId: String(index),
      title: `Film ${index}`,
      ...art,
      status: null,
    }));

    const groups = paletteGroups("WITCH", { ...mine, titles: { results, unavailable: [] } }, TODAY);

    expect(groups[0]?.items).toHaveLength(7);
    expect(outline(groups).slice(1)).toEqual([["Youniverses", ["The Witcher"]]]);
  });

  it("lists nothing when nothing matches", () => {
    expect(paletteGroups("zzzz", mine, TODAY)).toEqual([]);
  });

  it("says which sources did not answer, in place of their titles", () => {
    const partly = paletteGroups(
      "dune",
      { titles: { results: [], unavailable: ["movie", "tv"] } },
      TODAY,
    );

    expect(partly[0]).toEqual({
      label: "Titles",
      items: [],
      note: "Movies and TV could not be searched right now.",
    });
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
