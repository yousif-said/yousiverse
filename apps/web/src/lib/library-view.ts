import type { RouterOutputs } from "@yousiverse/api";
import type { IconName } from "@/components/ui/icon";
import { midSentence, untilLabel } from "./days";
import type { LibraryStatus } from "./library";
import type { MediaType } from "./media";
import type { Visibility } from "./visibility";

export type LibraryListEntry = RouterOutputs["library"]["list"]["entries"][number];
export type Progress = NonNullable<LibraryListEntry["progress"]>;

/** The orders the library offers, in the words for each. The first is the default. */
export const SORT_LABELS = { recent: "Recent", rating: "Your rating", title: "A to Z" } as const;
export type LibrarySort = keyof typeof SORT_LABELS;
export const LIBRARY_SORTS = Object.keys(SORT_LABELS) as LibrarySort[];

export function isLibrarySort(value: unknown): value is LibrarySort {
  return LIBRARY_SORTS.includes(value as LibrarySort);
}

export type LibraryChoices = {
  type?: MediaType;
  status?: LibraryStatus;
  sort?: LibrarySort;
  /** How many titles of the one chosen status to show, once "Show more" has been used. */
  show?: number;
  /** A genre, as an address names it: "science-fiction". */
  genre?: string;
};

/** How many titles each shelf shows before "See all", and each "Show more" adds. */
export const SHELF_LENGTH = 20;
export const SHOW_STEP = 120;
const MAX_SHOWN = 3000;

/** The `show` choice from an address: a whole number of steps, or nothing. */
export function shownFrom(value: unknown): number | undefined {
  const asked = typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isInteger(asked) || asked <= SHOW_STEP) return undefined;
  return Math.min(asked, MAX_SHOWN);
}

/**
 * The library's address with these choices made. The default order (most recent first) is
 * left out, so the plain library stays at `/library` and older links keep their meaning.
 */
export function libraryViewPath({ type, status, sort, show, genre }: LibraryChoices = {}): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  if (genre) params.set("genre", genre);
  if (sort && sort !== "recent") params.set("sort", sort);
  if (show) params.set("show", String(show));
  return params.size > 0 ? `/library?${params}` : "/library";
}

/** How an entry that not everyone can see is marked for its owner. */
export const LIMITED_TO: Record<
  Exclude<Visibility, "public">,
  { label: string; icon: IconName }
> = {
  friends: { label: "Friends only", icon: "clubs" },
  private: { label: "Only you", icon: "lock" },
};

type ProgressLine = {
  text: string;
  /** How far through the season, 0 to 100. */
  percent: number;
};

/**
 * How far through a show its owner is, in words: "Season 2, episode 7 is next". It is measured
 * within the season the person is in.
 */
export function progressLine(progress: Progress, today: string): ProgressLine {
  const { next } = progress;
  if (!next) return { text: "All caught up", percent: 100 };
  const episode = `Season ${next.seasonNumber}, episode ${next.episodeNumber}`;
  const percent = (next.watchedInSeason / next.inSeason) * 100;
  if (!next.airDate) return { text: `${episode} has no date yet`, percent };
  const text =
    next.airDate <= today
      ? `${episode} is next`
      : `${episode} airs ${midSentence(untilLabel(next.airDate, today))}`;
  return { text, percent };
}
