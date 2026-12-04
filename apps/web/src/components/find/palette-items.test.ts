import { describe, expect, it } from "vitest";
import { type PaletteSources, paletteGroups } from "./palette-items";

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
  it("groups what matches, and ends with the way to the search page", () => {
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
                titles: ["Dune", "Arrival", "Sicario"],
              },
            ],
            authors: ["Frank Herbert"],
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
      ["Creators", ["Denis Villeneuve", "Frank Herbert"]],
      ["People", ["Dana Dune"]],
      ["Lists", ["Desert planets, Dune first", "Dune adaptations"]],
      ["Clubs", ["Dune readers"]],
      ["Youniverses", ["Dune"]],
      [null, ["Titles and creators for “dune”", "Users named “dune”"]],
    ]);
    const rows = (label: string) =>
      groups.find((group) => group.label === label)?.items.map((item) => [item.href, item.sub]);
    expect(rows("Creators")).toEqual([
      ["/creators/person/137427", "Director · Dune, Arrival"],
      ["/creators/author/Frank%20Herbert", "Author"],
    ]);
    expect(rows("People")).toEqual([["/u/dunefan", "@dunefan"]]);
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
    expect(groups.at(-1)?.items.map((item) => item.href)).toEqual([
      "/search?q=dune",
      "/people?q=dune",
    ]);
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
    expect(outline(groups).slice(1)).toEqual([
      ["Youniverses", ["The Witcher"]],
      [null, ["Titles and creators for “WITCH”", "Users named “WITCH”"]],
    ]);
  });

  it("always ends with the search rows, even when nothing matches", () => {
    expect(outline(paletteGroups("zzzz", mine, TODAY))).toEqual([
      [null, ["Titles and creators for “zzzz”", "Users named “zzzz”"]],
    ]);
  });

  it("says which sources did not answer, in place of their titles", () => {
    const partly = paletteGroups(
      "dune",
      { titles: { results: [], unavailable: ["movie", "tv"] } },
      TODAY,
    );
    const failed = paletteGroups("dune", { titlesFailed: true }, TODAY);

    expect(partly[0]).toEqual({
      label: "Titles",
      items: [],
      note: "Movies and TV could not be searched right now.",
    });
    expect(failed[0]?.note).toBe("Titles could not be searched right now. Try again in a minute.");
  });
});
