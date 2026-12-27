import { describe, expect, it } from "vitest";
import type { Universe, UniverseLink, UniverseTitle } from "./links";
import type { MediaType } from "./media";
import {
  basedOn,
  mapColumns,
  neighborsOf,
  placeLine,
  placesOf,
  sharedStart,
  shortName,
  wayIn,
  yearSpan,
} from "./universe-layout";

const title = (mediaId: string, type: MediaType, releaseYear: number | null, name = mediaId) =>
  ({ mediaId, type, releaseYear, title: name }) as UniverseTitle;

const link = (fromMediaId: string, toMediaId: string, kind: UniverseLink["kind"]) => ({
  fromMediaId,
  toMediaId,
  kind,
});

const POTTER = [
  title("b1", "book", 1997, "Harry Potter and the Philosopher's Stone"),
  title("b2", "book", 1998, "Harry Potter and the Chamber of Secrets"),
  title("m1", "movie", 2001, "Harry Potter and the Philosopher's Stone"),
  title("m2", "movie", 2002, "Harry Potter and the Chamber of Secrets"),
  title("g1", "game", 2023, "Hogwarts Legacy"),
];
const UNIVERSE = {
  id: "b1",
  name: "Harry Potter",
  titles: POTTER,
  links: [
    link("b2", "b1", "sequel_of"),
    link("m2", "m1", "sequel_of"),
    link("m1", "b1", "adaptation_of"),
    link("m2", "b2", "adaptation_of"),
    link("g1", "b1", "same_franchise"),
  ],
} as unknown as Universe;

describe("mapColumns", () => {
  it("lets nearby years share a column when their titles are in different lanes", () => {
    const columns = mapColumns([
      title("a", "book", 2000),
      title("b", "movie", 2001),
      title("c", "movie", 2002),
    ]);
    expect(columns.map((column) => [column.from, column.to])).toEqual([
      [2000, 2001],
      [2002, 2002],
    ]);
  });

  it("never spans more than three years, and puts undated titles last", () => {
    const columns = mapColumns([
      title("undated", "game", null),
      title("a", "book", 2000),
      title("b", "movie", 2002),
      title("c", "game", 2003),
    ]);
    expect(columns.map((column) => [column.from, column.to])).toEqual([
      [2000, 2002],
      [2003, 2003],
      [null, null],
    ]);
  });
});

describe("yearSpan", () => {
  it("shortens the second year within a century", () => {
    expect(yearSpan(2000, 2001)).toBe("2000–01");
    expect(yearSpan(1999, 2001)).toBe("1999–2001");
    expect(yearSpan(2004, 2004)).toBe("2004");
    expect(yearSpan(null, null)).toBe("TBA");
  });
});

describe("names", () => {
  it("finds what a series' names share, without a dangling 'and the'", () => {
    expect(sharedStart(POTTER.slice(0, 2).map((t) => t.title))).toBe("Harry Potter");
    expect(
      sharedStart(["Fantastic Beasts and Where to Find Them", "Fantastic Beasts: The Crimes"]),
    ).toBe("Fantastic Beasts");
    expect(sharedStart(["Dune"])).toBe("");
    expect(sharedStart(["Deathly Hallows: Part 1", "Deathly Hallows: Part 2"])).toBe(
      "Deathly Hallows",
    );
  });

  it("drops the series' words from a name, and keeps a name that would be left empty", () => {
    expect(shortName("Harry Potter and the Chamber of Secrets", "Harry Potter")).toBe(
      "Chamber of Secrets",
    );
    expect(shortName("Fantastic Beasts: The Crimes", "Fantastic Beasts")).toBe("The Crimes");
    expect(shortName("Dune", "Dune")).toBe("Dune");
    expect(shortName("Hogwarts Legacy", "Harry Potter")).toBe("Hogwarts Legacy");
  });
});

describe("placesOf", () => {
  it("numbers each title within its own series of one medium", () => {
    const places = placesOf(UNIVERSE);
    const film = places.get("m2");
    expect(film?.short).toBe("Chamber of Secrets");
    expect(film && placeLine(film)).toBe("Harry Potter movies · Movie 2 of 2");
    const game = places.get("g1");
    expect(game && placeLine(game)).toBeNull();
  });
});

describe("wayIn", () => {
  it("starts at the first title, then follows what the person is on or has not finished", () => {
    expect(wayIn(POTTER, {})).toEqual({ id: "b1", label: "Start here" });
    expect(wayIn(POTTER, { b1: "finished", b2: "want" })).toEqual({ id: "b2", label: "Up next" });
    expect(wayIn(POTTER, { b1: "finished", m1: "in_progress" })).toEqual({
      id: "m1",
      label: "Up next",
    });
    const done = Object.fromEntries(POTTER.map((t) => [t.mediaId, "finished" as const]));
    expect(wayIn(POTTER, done)).toBeNull();
  });
});

describe("links", () => {
  it("names what a title is based on, and every title it is joined to", () => {
    expect(basedOn(UNIVERSE, "m2").map((t) => t.mediaId)).toEqual(["b2"]);
    expect(basedOn(UNIVERSE, "b2")).toEqual([]);
    expect([...neighborsOf(UNIVERSE, "b1")].sort()).toEqual(["b2", "g1", "m1"]);
    expect(neighborsOf(UNIVERSE, null).size).toBe(0);
  });
});
