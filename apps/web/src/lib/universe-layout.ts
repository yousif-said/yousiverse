import type { LibraryStatus } from "./library";
import { directRelations, type Universe, type UniverseTitle } from "./links";
import { MEDIA, type MediaType } from "./media";

export type Statuses = Record<string, LibraryStatus>;

export const LANES: MediaType[] = ["book", "movie", "tv", "game"];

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

const YEARS_PER_COLUMN = 3;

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
  name: string;
  titles: UniverseTitle[];
};

const CONNECTORS = new Set(["and", "the", "of", "a", "an", "in"]);
const NUMBERED = new Set(["part", "volume", "vol.", "episode", "chapter"]);
const bare = (word: string) => word.toLowerCase().replace(/[:,–—-]+$/, "");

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
  const isLeftOver = (word: string) =>
    CONNECTORS.has(word) || (NUMBERED.has(word) && words.length > 1);
  while (words.length > 0 && isLeftOver(bare(words.at(-1) ?? ""))) words.pop();
  const shared = words.join(" ").replace(/[:,–—-]+$/, "");
  return shared.length >= 3 ? shared : "";
}

export function shortName(title: string, prefix: string): string {
  if (!prefix || !title.toLowerCase().startsWith(prefix.toLowerCase())) return title;
  const rest = title
    .slice(prefix.length)
    .replace(/^[\s:–—-]*(and the |and )?/i, "")
    .trim();
  return rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : title;
}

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
  index: number;
  short: string;
};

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
  movie: { one: "Movie", many: "movies" },
  tv: { one: "Show", many: "shows" },
  game: { one: "Game", many: "games" },
  book: { one: "Book", many: "books" },
};

export function placeLine({ series, index }: Place): string | null {
  if (series.titles.length < 2) return null;
  const words = SERIES_WORDS[series.type];
  const name = series.name
    ? `${series.name} ${words.many}`
    : `A ${MEDIA[series.type].one.toLowerCase()} series`;
  return `${name} · ${words.one} ${index + 1} of ${series.titles.length}`;
}

export function basedOn(universe: Universe, mediaId: string): UniverseTitle[] {
  return (
    directRelations(universe.links, universe.titles, mediaId).find(
      ({ relation }) => relation === "Based on",
    )?.titles ?? []
  );
}

export function neighborsOf(universe: Universe, mediaId: string | null): Set<string> {
  if (!mediaId) return new Set();
  return new Set(
    universe.links.flatMap(({ fromMediaId, toMediaId }) =>
      fromMediaId === mediaId ? toMediaId : toMediaId === mediaId ? fromMediaId : [],
    ),
  );
}
