import type { LibraryStatus } from "./library";
import { directRelations, type Universe, type UniverseTitle } from "./links";
import { MEDIA, type MediaType } from "./media";

/** The signed-in person's status for each title, by media id. */
export type Statuses = Record<string, LibraryStatus>;

// Top to bottom, a story usually starts as a book and ends as a game.
export const LANES: MediaType[] = ["book", "movie", "tv", "game"];

/**
 * Where a person begins: the first title before they have finished or started any, then the one
 * they are on, or else the first they have not finished.
 */
export function wayIn(
  titles: UniverseTitle[],
  status: Statuses,
): { id: string; label: string } | null {
  const begun = titles.some((title) =>
    ["finished", "in_progress"].includes(status[title.mediaId] ?? ""),
  );
  if (!begun) return titles[0] ? { id: titles[0].mediaId, label: "Start here" } : null;
  const next =
    titles.find((title) => status[title.mediaId] === "in_progress") ??
    titles.find((title) => !["finished", "dropped"].includes(status[title.mediaId] ?? ""));
  return next ? { id: next.mediaId, label: "Up next" } : null;
}

/** "2000–01" for a column of the map that holds more than one year. */
export function yearSpan(from: number | null, to: number | null): string {
  if (from === null) return "TBA";
  if (to === null || to === from) return String(from);
  return Math.floor(from / 100) === Math.floor(to / 100)
    ? `${from}–${String(to).slice(-2)}`
    : `${from}–${to}`;
}

export type MapColumn = {
  from: number | null;
  to: number | null;
  cells: Partial<Record<MediaType, UniverseTitle[]>>;
};

// The most years one column of the map spans.
const YEARS_PER_COLUMN = 3;

/**
 * The map's columns, in release order. Years that follow each other share a column while their
 * titles sit in different lanes, so a long universe is about half as wide; nothing ever stands
 * left of anything older than it. Titles with no year make the last column.
 */
export function mapColumns(titles: UniverseTitle[]): MapColumn[] {
  const byYear = new Map<number | null, UniverseTitle[]>();
  for (const title of titles) {
    byYear.set(title.releaseYear, [...(byYear.get(title.releaseYear) ?? []), title]);
  }
  const years = [...byYear.keys()].sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
  const columns: MapColumn[] = [];
  for (const year of years) {
    const group = byYear.get(year) ?? [];
    const last = columns.at(-1);
    const fits =
      last &&
      year !== null &&
      last.from !== null &&
      year - last.from < YEARS_PER_COLUMN &&
      group.every((title) => !last.cells[title.type]);
    const column = fits ? last : { from: year, to: year, cells: {} };
    for (const title of group) {
      column.cells[title.type] = [...(column.cells[title.type] ?? []), title];
    }
    column.to = year;
    if (!fits) columns.push(column);
  }
  return columns;
}

export type Series = {
  id: string;
  type: MediaType;
  /** What its titles' names share: "Harry Potter". Empty when they share nothing. */
  name: string;
  /** In release order. */
  titles: UniverseTitle[];
};

const CONNECTORS = new Set(["and", "the", "of", "a", "an", "in"]);
const bare = (word: string) => word.toLowerCase().replace(/[:,–—-]+$/, "");

/** The words every name starts with, without a dangling "and the": "Harry Potter". */
export function sharedStart(names: string[]): string {
  const [first = [], ...rest] = names.map((name) => name.split(/\s+/));
  if (rest.length === 0) return "";
  let length = first.length;
  for (const words of rest) {
    let same = 0;
    while (same < length && bare(words[same] ?? "") === bare(first[same] ?? "")) same++;
    length = same;
  }
  const words = first.slice(0, length);
  while (words.length > 0 && CONNECTORS.has(bare(words.at(-1) ?? ""))) words.pop();
  const shared = words.join(" ").replace(/[:,–—-]+$/, "");
  return shared.length >= 3 ? shared : "";
}

/** A name without the words its series already says: "Chamber of Secrets". */
export function shortName(title: string, prefix: string): string {
  if (!prefix || !title.toLowerCase().startsWith(prefix.toLowerCase())) return title;
  const rest = title
    .slice(prefix.length)
    .replace(/^[\s:–—-]*(and the |and )?/i, "")
    .trim();
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : title;
}

/**
 * The universe split into series: titles of one medium joined by sequel links. A title in no
 * series is a series of one.
 */
export function seriesOf(universe: Universe): Series[] {
  const parent = new Map(universe.titles.map((title) => [title.mediaId, title.mediaId]));
  const root = (id: string): string => {
    const up = parent.get(id) ?? id;
    return up === id ? id : root(up);
  };
  const typeOf = new Map(universe.titles.map((title) => [title.mediaId, title.type]));
  for (const { kind, fromMediaId, toMediaId } of universe.links) {
    if (kind === "sequel_of" && typeOf.get(fromMediaId) === typeOf.get(toMediaId)) {
      parent.set(root(fromMediaId), root(toMediaId));
    }
  }
  const groups = new Map<string, UniverseTitle[]>();
  for (const title of universe.titles) {
    const key = root(title.mediaId);
    groups.set(key, [...(groups.get(key) ?? []), title]);
  }
  return [...groups].flatMap(([id, titles]) => {
    const [first] = titles;
    if (!first) return [];
    const name = titles.length > 1 ? sharedStart(titles.map((title) => title.title)) : "";
    return { id, type: first.type, name, titles };
  });
}

export type Place = {
  series: Series;
  /** Counted from 0. */
  index: number;
  /** Its name without its series' words. */
  short: string;
};

/** For each title: its series, where it stands in it, and its shortened name. */
export function placesOf(universe: Universe): Map<string, Place> {
  const places = new Map<string, Place>();
  for (const series of seriesOf(universe)) {
    const prefix = series.titles.length > 1 ? series.name : universe.name;
    series.titles.forEach((title, index) => {
      places.set(title.mediaId, { series, index, short: shortName(title.title, prefix) });
    });
  }
  return places;
}

const SERIES_WORDS: Record<MediaType, { one: string; many: string }> = {
  movie: { one: "Film", many: "films" },
  tv: { one: "Show", many: "shows" },
  game: { one: "Game", many: "games" },
  book: { one: "Book", many: "books" },
};

/** "Harry Potter films · Film 2 of 8" for a title in a series; null for one that stands alone. */
export function placeLine({ series, index }: Place): string | null {
  if (series.titles.length < 2) return null;
  const words = SERIES_WORDS[series.type];
  const name = series.name
    ? `${series.name} ${words.many}`
    : `A ${MEDIA[series.type].one.toLowerCase()} series`;
  return `${name} · ${words.one} ${index + 1} of ${series.titles.length}`;
}

/** The titles a title is adapted from: what the list names under it. */
export function basedOn(universe: Universe, mediaId: string): UniverseTitle[] {
  return (
    directRelations(universe.links, universe.titles, mediaId).find(
      ({ relation }) => relation === "Based on",
    )?.titles ?? []
  );
}

/** The media ids joined to this one by a line on the map. */
export function neighborsOf(universe: Universe, mediaId: string | null): Set<string> {
  if (!mediaId) return new Set();
  return new Set(
    universe.links.flatMap(({ fromMediaId, toMediaId }) =>
      fromMediaId === mediaId ? toMediaId : toMediaId === mediaId ? fromMediaId : [],
    ),
  );
}
