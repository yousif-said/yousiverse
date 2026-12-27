import type { RouterOutputs } from "@yousiverse/api";
import { type Era, isEra } from "@yousiverse/api/words";
import type { IconName } from "@/components/ui/icon";
import { midSentence, untilLabel } from "./days";
import { episodeLabel } from "./home";
import { isLibraryStatus, type LibraryStatus } from "./library";
import { isMediaType, type MediaType } from "./media";
import type { Visibility } from "./visibility";

export type LibraryListEntry = RouterOutputs["library"]["list"]["entries"][number];
export type Progress = NonNullable<LibraryListEntry["progress"]>;

export const LIBRARY_SORTS = ["recent", "rating", "title"] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number] | "lowest";

export function isLibrarySort(value: unknown): value is LibrarySort {
  return value === "lowest" || LIBRARY_SORTS.some((sort) => sort === value);
}

/** What a library can be narrowed and sorted by, whoever's it is. */
export type LibraryFilters = {
  type?: MediaType;
  status?: LibraryStatus;
  genre?: string;
  era?: Era;
  sort?: LibrarySort;
};

export type LibraryChoices = LibraryFilters & { show?: number };

type Asked = Record<string, string | string[] | undefined>;

export function filtersFrom({ type, status, genre, era, sort }: Asked) {
  return {
    type: isMediaType(type) ? type : undefined,
    status: isLibraryStatus(status) ? status : undefined,
    genre: typeof genre === "string" ? genre : undefined,
    era: isEra(era) ? era : undefined,
    sort: isLibrarySort(sort) ? sort : "recent",
  } satisfies LibraryFilters;
}

export function addFilters(
  params: URLSearchParams,
  { type, status, genre, era, sort }: LibraryFilters,
): void {
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  if (genre) params.set("genre", genre);
  if (era) params.set("era", era);
  if (sort && sort !== "recent") params.set("sort", sort);
}

export const SHELF_LENGTH = 20;
export const SHOW_STEP = 120;
const MAX_SHOWN = 3000;

export function shownFrom(value: unknown): number | undefined {
  const asked = typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isInteger(asked) || asked <= SHOW_STEP) return undefined;
  return Math.min(asked, MAX_SHOWN);
}

export function libraryViewPath({ show, ...filters }: LibraryChoices = {}): string {
  const params = new URLSearchParams();
  addFilters(params, filters);
  if (show) params.set("show", String(show));
  return params.size > 0 ? `/library?${params}` : "/library";
}

export const LIMITED_TO: Record<
  Exclude<Visibility, "public">,
  { label: string; icon: IconName }
> = {
  friends: { label: "Friends only", icon: "clubs" },
  private: { label: "Only you", icon: "lock" },
};

type ProgressLine = {
  text: string;
  percent: number;
};

export function progressLine(progress: Progress, today: string): ProgressLine {
  const { next } = progress;
  if (!next) return { text: "All caught up", percent: 100 };
  const episode = episodeLabel(next.seasonNumber, next.episodeNumber);
  const percent = (next.watchedInSeason / next.inSeason) * 100;
  if (!next.airDate) return { text: `${episode} has no date yet`, percent };
  const text =
    next.airDate <= today
      ? `${episode} is next`
      : `${episode} airs ${midSentence(untilLabel(next.airDate, today))}`;
  return { text, percent };
}
