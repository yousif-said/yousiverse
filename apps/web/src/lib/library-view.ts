import type { RouterOutputs } from "@yousiverse/api";
import type { IconName } from "@/components/ui/icon";
import { midSentence, untilLabel } from "./days";
import type { LibraryStatus } from "./library";
import type { MediaType } from "./media";
import type { Visibility } from "./visibility";

export type LibraryListEntry = RouterOutputs["library"]["list"]["entries"][number];
export type Progress = NonNullable<LibraryListEntry["progress"]>;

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

  show?: number;

  genre?: string;
};

export const SHELF_LENGTH = 20;
export const SHOW_STEP = 120;
const MAX_SHOWN = 3000;

export function shownFrom(value: unknown): number | undefined {
  const asked = typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isInteger(asked) || asked <= SHOW_STEP) return undefined;
  return Math.min(asked, MAX_SHOWN);
}

export function libraryViewPath({ type, status, sort, show, genre }: LibraryChoices = {}): string {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  if (genre) params.set("genre", genre);
  if (sort && sort !== "recent") params.set("sort", sort);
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
  const episode = `Season ${next.seasonNumber}, episode ${next.episodeNumber}`;
  const percent = (next.watchedInSeason / next.inSeason) * 100;
  if (!next.airDate) return { text: `${episode} has no date yet`, percent };
  const text =
    next.airDate <= today
      ? `${episode} is next`
      : `${episode} airs ${midSentence(untilLabel(next.airDate, today))}`;
  return { text, percent };
}
